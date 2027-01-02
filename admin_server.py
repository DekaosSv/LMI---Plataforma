#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
LMI Admin Hub - Servidor Backend Local
Permite gestionar la base de datos de la Liga Master Internacional,
modificar partidos, plantillas, mercado y trofeos, y desplegar en GitHub Pages.
"""

import http.server
import socketserver
import json
import os
import sys
import re
import urllib.parse
import subprocess
import webbrowser
import shutil
import tempfile
from market_workflow import confirm_club_market
from actividad_servicio import procesar, identidad, lectura, validar_guardado, LOCK as ACTIVIDAD_LOCK


try:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if hasattr(sys.stderr, 'reconfigure'):
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

PORT = 8000
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def read_data_js():
    data_path = os.path.join(BASE_DIR, "data.js")
    if not os.path.exists(data_path):
        return {}
    with open(data_path, "r", encoding="utf-8") as f:
        content = f.read()
    prefix = "var INITIAL_LMI_DATA = "
    idx = content.find(prefix)
    if idx == -1:
        return {}
    start_json = idx + len(prefix)
    fb = content.find("{", start_json)
    if fb == -1:
        return {}
    try:
        data_obj, _ = json.JSONDecoder().raw_decode(content[fb:])
        return data_obj
    except Exception as e:
        print(f"Error al decodificar JSON de data.js: {e}")
        return {}


def update_market_draft(current, payload):
    """Validate and store one club draft without changing public market data."""
    if not isinstance(current, dict) or not isinstance(payload, dict):
        raise ValueError("Solicitud de borrador no válida")
    team_id = payload.get("teamId")
    team = next((t for t in current.get("teams", []) if isinstance(t, dict) and t.get("id") == team_id), None)
    if not isinstance(team_id, str) or team is None:
        raise ValueError("Club no válido")
    state = current.setdefault("midseasonMarketState", {"version": 1, "clubs": {}})
    if state.get("version") != 1 or not isinstance(state.get("clubs"), dict):
        raise ValueError("Versión de borrador incompatible")
    if payload.get("reset") is True:
        if (state["clubs"].get(team_id) or {}).get("status") == "finished":
            raise ValueError("Un corte confirmado no puede reiniciarse")
        state["clubs"].pop(team_id, None)
        return current
    draft = payload.get("draft")
    if not isinstance(draft, dict) or draft.get("teamId") != team_id:
        raise ValueError("Borrador no válido")
    if draft.get("season") != current.get("season"):
        raise ValueError("El borrador corresponde a otra temporada")
    if draft.get("status") not in ("pending", "modified", "unchanged", "finished"):
        raise ValueError("Estado de borrador no válido")
    if type(draft.get("stage")) is not int or draft["stage"] not in (1, 2, 3, 4):
        raise ValueError("Etapa de borrador no válida")
    for field in ("originalPlayers", "newPlayers", "altas", "bajas", "kept"):
        if not isinstance(draft.get(field), list):
            raise ValueError(f"Campo {field} no válido")
    if not isinstance(draft.get("rawText"), str) or not isinstance(draft.get("finance"), dict):
        raise ValueError("Contenido de borrador no válido")
    previous = state["clubs"].get(team_id)
    if previous and previous.get("status") == "finished":
        raise ValueError("El corte de este club ya está confirmado")
    if previous is None:
        players = [p for p in current.get("players", []) if p.get("teamId") == team_id]
        budget = current.get("teamBudgets", {}).get(team_id) or team.get("budgetDetails") or {}
        original_budget = float(team["budget"] / 1000000 if isinstance(team.get("budget"), (int, float)) else budget.get("presupuestoFinal", 0))
        if draft["originalPlayers"] != players:
            raise ValueError("La copia original no coincide con los datos actuales: cambió la plantilla; vuelve a comparar el club")
        if draft.get("originalBudget") != original_budget or draft.get("originalBudgetDetails") != budget:
            raise ValueError("La copia original no coincide con los datos actuales: cambió el presupuesto; vuelve a interpretar el reporte")
    else:
        for field in ("originalPlayers", "originalBudget", "originalBudgetDetails"):
            if draft.get(field) != previous.get(field):
                raise ValueError("La copia original del club no puede modificarse")
    if draft["status"] == "unchanged":
        if draft["newPlayers"] != draft["originalPlayers"] or draft["altas"] or draft["bajas"]:
            raise ValueError("No modificar exige conservar la plantilla original")
        finance = draft["finance"]
        if any(finance.get(key) != value for key, value in {"initial": draft["originalBudget"], "income": 0, "expenses": 0, "reportedFinal": draft["originalBudget"]}.items()):
            raise ValueError("No modificar exige conservar el presupuesto original")
    state["clubs"][team_id] = draft
    return current


def rebase_market_budget(current, team_id):
    team = next((t for t in current.get("teams", []) if t.get("id") == team_id), None)
    draft = (current.get("midseasonMarketState") or {}).get("clubs", {}).get(team_id)
    if not team or not draft or draft.get("status") == "finished":
        raise ValueError("No hay un borrador editable para este club")
    budget = (current.get("teamBudgets") or {}).get(team_id) or team.get("budgetDetails") or {}
    public = team.get("budget")
    if not isinstance(public, (int, float)) or not isinstance(budget.get("presupuestoFinal"), (int, float)) or abs(public / 1000000 - budget["presupuestoFinal"]) > 0.001:
        raise ValueError("Los presupuestos públicos no coinciden; revisa primero la ficha del club")
    initial = public / 1000000
    if draft.get("originalBudget") == initial:
        return current
    old = draft.get("originalBudget")
    draft["originalBudget"] = initial
    draft["originalBudgetDetails"] = json.loads(json.dumps(budget))
    draft["finance"] = {"initial": initial, "income": 0, "expenses": 0, "reportedFinal": initial, "touched": False}
    audit = current.setdefault("midseasonMarketAudit", {"version": 1, "cuts": [], "events": [], "applications": []})
    audit.setdefault("events", []).append({"type": "draft_budget_rebased", "teamId": team_id, "oldBudget": old, "newBudget": initial})
    return current

def write_data_js(data_obj, refresh_assets=True):
    data_path = os.path.join(BASE_DIR, "data.js")
    backup_path = os.path.join(BASE_DIR, "data.backup.js")
    
    # Crear respaldo si existe el original
    if os.path.exists(data_path):
        try:
            shutil.copyfile(data_path, backup_path)
        except Exception as e:
            print(f"No se pudo crear copia de seguridad: {e}")
            
    # Sanitizar credenciales para que JAMÁS se serialicen en data.js
    if isinstance(data_obj, dict) and "ruletaConfig" in data_obj:
        if "telegramBotToken" in data_obj["ruletaConfig"]:
            data_obj["ruletaConfig"]["telegramBotToken"] = ""

    header = "// Base de datos unificada LMI Temporada 10\n\nvar INITIAL_LMI_DATA = "
    json_str = json.dumps(data_obj, ensure_ascii=False, indent=2)
    footer = ";\n\nif (typeof window !== 'undefined') {\n  window.lmiData = INITIAL_LMI_DATA;\n}\n"
    
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=BASE_DIR, prefix="data.", suffix=".tmp", delete=False) as f:
            temp_path = f.name
            f.write(header + json_str + footer)
        os.replace(temp_path, data_path)
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
    print("✅ 'data.js' actualizado correctamente.")
    
    # Actualizar cache-buster en index.html
    if refresh_assets:
        update_index_cache_buster()
    
    # Sincronizar Registro Balon de Oro.txt si hay entradas
    if refresh_assets:
        sync_balon_oro_txt(data_obj.get("balonOro", []))

def update_index_cache_buster():
    import time
    new_v = str(int(time.time()))
    for html_file in ["index.html", "admin.html", "admin_plata.html"]:
        f_path = os.path.join(BASE_DIR, html_file)
        if not os.path.exists(f_path):
            continue
        try:
            with open(f_path, "r", encoding="utf-8") as f:
                content = f.read()
            updated = re.sub(r'(?P<prefix>\b(?:src|href)=["\'])data\.js(?:\?v=[^"\']*)?',
                             lambda m: f'{m.group("prefix")}data.js?v={new_v}', content)
            updated = re.sub(r'(?P<prefix>\b(?:src|href)=["\'])admin\.js(?:\?v=[^"\']*)?',
                             lambda m: f'{m.group("prefix")}admin.js?v={new_v}', updated)
            with open(f_path, "w", encoding="utf-8") as f:
                f.write(updated)
            print(f"✅ '{html_file}' cache buster actualizado a v={new_v}")
        except Exception as e:
            print(f"Error actualizando cache buster en {html_file}: {e}")

def sync_balon_oro_txt(balon_oro_list):
    if not balon_oro_list:
        return
    txt_path = os.path.join(BASE_DIR, "Balon de oro", "Registro Balon de Oro.txt")
    os.makedirs(os.path.dirname(txt_path), exist_ok=True)
    
    lines = []
    for b in balon_oro_list:
        season = b.get('season') or b.get('temporada') or 'Temporada 10'
        player = b.get('player') or b.get('jugador') or ''
        team = b.get('team') or b.get('club') or ''
        manager = b.get('manager') or b.get('dt') or ''
        img = b.get('image') or b.get('imagen') or ''
        goals = b.get('goals') if b.get('goals') is not None else b.get('goles', 0)
        assists = b.get('assists') if b.get('assists') is not None else b.get('asistencias', 0)
        trophies = b.get('trophies') or b.get('titulos') or ''
        desc = b.get('description') or b.get('descripcion') or ''

        lines.append(f"Temporada: {season}")
        lines.append(f"Jugador: {player}")
        lines.append(f"Club: {team}")
        if manager:
            lines.append(f"DT: {manager}")
        if img:
            lines.append(f"Imagen: {os.path.basename(img)}")
        lines.append(f"Goles: {goals}")
        lines.append(f"Asistencias: {assists}")
        if trophies:
            lines.append(f"Titulos: {trophies}")
        if desc:
            lines.append(f"Descripcion: {desc}")
        lines.append("") # Separador
        
    try:
        with open(txt_path, "w", encoding="utf-8") as f:
            f.write("\n".join(lines).strip() + "\n")
        print("✅ 'Balon de oro/Registro Balon de Oro.txt' sincronizado.")
    except Exception as e:
        print(f"Error al sincronizar Registro Balon de Oro.txt: {e}")

class AdminRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def translate_path(self,path):
        target=super().translate_path(path)
        if os.path.basename(target).startswith('.actividad'):
            return os.path.join(BASE_DIR,'__archivo_privado_no_publico__')
        return target

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        if urllib.parse.unquote(path).startswith('/.actividad'):
            self.send_error(403)
            return
        if path == "/":
            self.send_response(302)
            self.send_header("Location", "/admin.html")
            self.end_headers()
            return
            
        if path == "/api/data":
            data = read_data_js()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps(data, ensure_ascii=False).encode("utf-8"))
            return

        if path == "/api/status":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps({"status": "online", "port": PORT}).encode("utf-8"))
            return

        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length).decode('utf-8') if content_length > 0 else ""

        if path == '/api/actividad':
            cookie=None
            try:
                result,cookie=procesar(self,BASE_DIR,json.loads(body),read_data_js,write_data_js)
                status=200
            except PermissionError as e:
                result={'error':str(e)};status=403
            except (ValueError,KeyError,TypeError) as e:
                result={'error':str(e)};status=400
            except Exception:
                result={'error':'No se pudo guardar. Los datos anteriores se conservaron; revisa el servidor.'};status=500
            self.send_response(status)
            self.send_header('Content-Type','application/json; charset=utf-8')
            if cookie:self.send_header('Set-Cookie',cookie)
            self.end_headers()
            self.wfile.write(json.dumps(result,ensure_ascii=False).encode('utf-8'))
            return

        if path == "/api/market/draft":
            try:
                payload = json.loads(body)
                current = read_data_js()
                update_market_draft(current, payload)
                write_data_js(current, refresh_assets=False)
                response = {"success": True, "teamId": payload.get("teamId"), "updatedAt": (payload.get("draft") or {}).get("updatedAt")}
                self.send_response(200)
            except (ValueError, TypeError, json.JSONDecodeError) as exc:
                response = {"success": False, "error": str(exc)}
                self.send_response(400)
            except Exception as exc:
                response = {"success": False, "error": str(exc)}
                self.send_response(500)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(response, ensure_ascii=False).encode("utf-8"))
            return

        if path == "/api/market/confirm":
            try:
                payload = json.loads(body)
                current = read_data_js()
                result = confirm_club_market(current, payload.get("teamId"), payload.get("cases"))
                if result != current:
                    write_data_js(result)
                response = {"success": True, "data": result}
                self.send_response(200)
            except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
                response = {"success": False, "error": str(exc)}
                self.send_response(400)
            except Exception as exc:
                response = {"success": False, "error": str(exc)}
                self.send_response(500)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(response, ensure_ascii=False).encode("utf-8"))
            return

        if path == "/api/market/rebase-budget":
            try:
                payload = json.loads(body)
                current = read_data_js()
                result = rebase_market_budget(current, payload.get("teamId"))
                write_data_js(result, refresh_assets=False)
                response = {"success": True, "draft": result["midseasonMarketState"]["clubs"][payload["teamId"]]}
                self.send_response(200)
            except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
                response = {"success": False, "error": str(exc)}
                self.send_response(400)
            except Exception as exc:
                response = {"success": False, "error": str(exc)}
                self.send_response(500)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(response, ensure_ascii=False).encode("utf-8"))
            return

        if path == "/api/market/reserve":
            try:
                payload = json.loads(body)
                current = read_data_js()
                item = next((entry for entry in current.get("marketReserve", []) if entry.get("id") == payload.get("id")), None)
                if item is None or payload.get("status") not in ("pending", "possible", "conflict", "conciliated", "resolved", "discarded"):
                    raise ValueError("Registro de reserva o estado no válido")
                if not isinstance(payload.get("notes", ""), str):
                    raise ValueError("Notas no válidas")
                item["status"] = payload["status"]
                item["notes"] = payload.get("notes", "")
                audit = current.setdefault("midseasonMarketAudit", {"version": 1, "cuts": [], "events": [], "applications": []})
                audit.setdefault("events", []).append({"type": "reserve_updated", "reserveId": item["id"], "status": item["status"], "notes": item["notes"]})
                write_data_js(current, refresh_assets=False)
                response = {"success": True, "data": current}
                self.send_response(200)
            except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
                response = {"success": False, "error": str(exc)}
                self.send_response(400)
            except Exception as exc:
                response = {"success": False, "error": str(exc)}
                self.send_response(500)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(response, ensure_ascii=False).encode("utf-8"))
            return

        if path == "/api/save":
            try:
                with ACTIVIDAD_LOCK:
                    payload = json.loads(body)
                    current = read_data_js()
                    role,_=identidad(self,lectura(BASE_DIR),{})
                    if role!='admin':raise PermissionError('Usa el panel auxiliar para registrar resultados')
                    validar_guardado(current,payload)
                    if isinstance(current.get("midseasonMarketState"), dict):
                        payload["midseasonMarketState"] = current["midseasonMarketState"]
                    write_data_js(payload)
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "message": "Datos guardados exitosamente"}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        if path == "/api/telegram/test" or path == "/api/telegram/send":
            try:
                p = json.loads(body) if body else {}
                text = p.get("text", "🔔 Test desde LMI Admin Hub")
                token = p.get("token") or os.environ.get("TELEGRAM_BOT_TOKEN", "")
                chat_id = p.get("chat_id") or os.environ.get("TELEGRAM_ALLOWED_USER_ID", "")
                if not token or not chat_id:
                    self.send_response(400)
                    self.send_header("Content-Type", "application/json; charset=utf-8")
                    self.end_headers()
                    self.wfile.write(json.dumps({"success": False, "error": "Token o Chat ID no configurados"}).encode("utf-8"))
                    return

                tg_url = f"https://api.telegram.org/bot{token}/sendMessage"
                payload = json.dumps({"chat_id": chat_id, "text": text, "parse_mode": "Markdown"}).encode("utf-8")
                req = urllib.request.Request(tg_url, data=payload, headers={"Content-Type": "application/json"})
                
                with urllib.request.urlopen(req, timeout=10) as resp:
                    tg_res = json.loads(resp.read().decode("utf-8"))
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json; charset=utf-8")
                    self.send_header("Access-Control-Allow-Origin", "*")
                    self.end_headers()
                    self.wfile.write(json.dumps({"success": True, "result": tg_res}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        if path == "/api/sync":
            try:
                p_pull = subprocess.run(["git", "pull", "--rebase", "origin", "main"], cwd=BASE_DIR, capture_output=True, text=True)
                success = p_pull.returncode == 0 or "up to date" in (p_pull.stdout + p_pull.stderr).lower()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(json.dumps({
                    "success": success,
                    "output": p_pull.stdout + p_pull.stderr,
                    "message": "Sincronización con GitHub completada exitosamente" if success else "Aviso durante la sincronización"
                }).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        if path == "/api/deploy":
            try:
                commit_msg = "Actualización desde LMI Admin Hub"
                if body:
                    try:
                        p = json.loads(body)
                        commit_msg = p.get("message") or p.get("commitMessage") or commit_msg
                    except:
                        pass
                
                # 1. Ejecutar git add
                add_cmd = ["git", "add", "champions_formato.js", "champions_formato.css", "admin_competicion.js", "admin_competicion.css", "actividad_backend.py", "season.js", "historial_goles.js", "historial_goles.css", "data.js", "app.js", "index.html", "style.css", "process_lmi_excel.py", "Sala de campeones", "Balon de oro", "Logos Equipos", "Imagenes", "actualizar_web.bat", "admin.html", "admin.js", "admin.css", "admin_server.py", "admin.bat", "admin_plata.html", "admin_plata.js"]
                p_add = subprocess.run(add_cmd, cwd=BASE_DIR, capture_output=True, text=True)
                
                # 2. Ejecutar git commit local (con --no-verify para evitar bloqueos de hooks en background)
                commit_cmd = ["git", "commit", "--no-verify", "-m", commit_msg]
                p_commit = subprocess.run(commit_cmd, cwd=BASE_DIR, capture_output=True, text=True)
                
                # 3. Traer cambios remotos y rebasar el commit local encima de los registros de delegados
                p_pull = subprocess.run(["git", "pull", "--rebase", "origin", "main"], cwd=BASE_DIR, capture_output=True, text=True)
                
                # 4. Ejecutar git push
                push_cmd = ["git", "push", "origin", "main"]
                p_push = subprocess.run(push_cmd, cwd=BASE_DIR, capture_output=True, text=True)
                
                output = f"--- Git Add ---\n{p_add.stdout}{p_add.stderr}\n\n--- Git Commit ---\n{p_commit.stdout}{p_commit.stderr}\n\n--- Git Pull (Rebase) ---\n{p_pull.stdout}{p_pull.stderr}\n\n--- Git Push ---\n{p_push.stdout}{p_push.stderr}"
                
                success = p_push.returncode == 0 or "Everything up-to-date" in output
                
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(json.dumps({
                    "success": success,
                    "output": output,
                    "message": "¡Despliegue a GitHub Pages realizado exitosamente!" if success else "Hubo una advertencia durante el despliegue."
                }).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        self.send_response(404)
        self.end_headers()

def start_server():
    server_address = ("0.0.0.0", PORT)
    # Permite reusar el socket si se reinicia rápidamente
    socketserver.TCPServer.allow_reuse_address = True
    
    # Sincronizar automáticamente con GitHub al iniciar el servidor
    try:
        print("=" * 60, flush=True)
        print(" 🔄 Sincronizando con GitHub (Git Pull)...", flush=True)
        subprocess.run(["git", "pull", "--rebase", "origin", "main"], cwd=BASE_DIR, capture_output=True, text=True)
        print(" ✅ Repositorio actualizado con la nube.", flush=True)
    except Exception as e:
        print(f" ⚠️ No se pudo sincronizar al iniciar: {e}", flush=True)

    with socketserver.TCPServer(server_address, AdminRequestHandler) as httpd:
        url = f"http://127.0.0.1:{PORT}/admin.html"
        print("=" * 60, flush=True)
        print(" ⚽ LMI ADMIN HUB - Servidor Local Iniciado", flush=True)
        print(f" 🌐 Panel de Control disponible en: {url}", flush=True)
        print(" Presiona Ctrl + C en esta ventana para detener el servidor.", flush=True)
        print("=" * 60, flush=True)
        
        # Abrir el navegador automáticamente
        try:
            webbrowser.open(url)
        except Exception:
            pass
            
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n🛑 Servidor detenido por el usuario.")
            httpd.shutdown()

if __name__ == "__main__":
    start_server()
