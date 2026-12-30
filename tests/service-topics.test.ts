import assert from 'node:assert/strict';
import test from 'node:test';
import { groupServices, joinServiceName, splitServiceName } from '../src/lib/serviceTopics';
test('splits topic and option, including names registered before topics', () => {
  const cases: [string, string, string][] = [
    ['Esmaltação Gel - Simples', 'Esmaltação Gel', 'Simples'],
    ['Alongamento Nail Art', 'Alongamento', 'Nail Art'],
    ['Manutenção - Alongamento - Premium', 'Manutenção', 'Alongamento - Premium'],
    ['Manutenção de Alongamento', 'Manutenção de Alongamento', ''],
    ['Banho de Gel', 'Banho de Gel', ''],
    ['Spa dos Pés', 'Spa dos Pés', ''],
  ];
  for (const [name, topic, option] of cases) assert.deepEqual(splitServiceName(name), { topic, option });
});
test('saved names return the same topic and option', () => {
  assert.equal(joinServiceName(' Alongamento ', ' Premium '), 'Alongamento - Premium');
  assert.equal(joinServiceName('Banho de Gel', ''), 'Banho de Gel');
  assert.deepEqual(splitServiceName(joinServiceName('Mãos - Pés', 'Simples')), { topic: 'Mãos Pés', option: 'Simples' });
});
test('groups ignoring case and accents, cheapest option first, without losing services', () => {
  const topics = groupServices([
    { name: 'Esmaltação - Premium', price: '100' }, { name: 'Alongamento Simples', price: 140 },
    { name: 'esmaltacao - Simples', price: 70 },
  ]);
  assert.deepEqual(topics.map(t => t.services.map(s => s.name)), [['Alongamento Simples'], ['esmaltacao - Simples', 'Esmaltação - Premium']]);
  assert.equal(topics[1].minPrice, 70);
});
