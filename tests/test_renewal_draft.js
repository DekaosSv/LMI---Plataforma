const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const elements = {
  'renovation-team-select': { value: 'fcbayernmunich' },
  'renovation-tbody': { innerHTML: '' },
  'renovation-loaned-list': { innerHTML: '' },
  'renovation-report-preview': { value: '' },
  'renovation-total-final': { innerText: '' }
};
const context = vm.createContext({
  document: { addEventListener() {}, getElementById(id) { return elements[id] || null; } },
  window: { location: { protocol: 'file:' } },
  navigator: {}, console
});
vm.runInContext(fs.readFileSync(path.join(root, 'data.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), context);
vm.runInContext('lmiData = INITIAL_LMI_DATA', context);

const teamId = 'fcbayernmunich';
const loan = vm.runInContext(`loanedRenewalPlayers('${teamId}')[0]`, context);
const regular = vm.runInContext(`renewalPlayers('${teamId}')[0]`, context);
const before = vm.runInContext('buildRenewalReport()', context);
assert.ok(before.includes(`${loan.name}: Fin de préstamo; vuelve a su club propietario`));
assert.ok(!before.includes(`${loan.name} - *$`));

context.setLoanRenewalDecision(teamId, loan.id, 'promote');
assert.ok(elements['renovation-tbody'].innerHTML.includes(`id="renovation-input-${loan.id}"`));
assert.ok(!elements['renovation-loaned-list'].innerHTML.includes(loan.name));
assert.equal(vm.runInContext(`renewalPrice(lmiData.players.find(p => p.id === '${loan.id}'), '${teamId}')`, context), 0);
const promoted = vm.runInContext('buildRenewalReport()', context);
assert.ok(promoted.includes('[Subido desde préstamos]'));

context.setLoanRenewalDecision(teamId, regular.id, 'keep');
assert.ok(!elements['renovation-tbody'].innerHTML.includes(`id="renovation-input-${regular.id}"`));
assert.ok(elements['renovation-loaned-list'].innerHTML.includes(regular.name));
const moved = vm.runInContext('buildRenewalReport()', context);
assert.ok(moved.includes(`${regular.name}: Fin de préstamo; vuelve a su club propietario`));
assert.ok(!moved.includes(`${regular.name} - *$`));

context.setLoanRenewalDecision(teamId, regular.id, 'promote');
assert.ok(elements['renovation-tbody'].innerHTML.includes(`id="renovation-input-${regular.id}"`));
console.log('Renewal list moves, totals, and report verified.');
