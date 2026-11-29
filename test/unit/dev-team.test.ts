import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkMembers, cleanMember } from '../../src/dev-team/dev-team.rules';

test('cleanMember trims, fills the missing name from the other language and drops empty links', () => {
  const m = cleanMember({
    id: 'sama', group: 'student', nameAr: '  سما ', nameEn: '',
    links: [{ type: 'email', value: ' a@b.c ' }, { type: 'phone', value: '   ' }],
  });
  assert.equal(m.nameAr, 'سما');
  assert.equal(m.nameEn, 'سما');
  assert.equal(m.color, 'teal');
  assert.deepEqual(m.links, [{ type: 'email', value: 'a@b.c', label: '' }]);
  assert.equal(m.bioAr, '');
});

test('checkMembers refuses duplicate ids and members without any name', () => {
  const a = cleanMember({ id: 'a', group: 'student', nameAr: 'A' });
  assert.equal(checkMembers([a]), null);
  assert.equal(checkMembers([a, { ...a }]), 'duplicate_id');
  assert.equal(checkMembers([cleanMember({ id: 'b', group: 'student', nameAr: ' ', nameEn: '' })]), 'name_required');
  assert.equal(checkMembers([]), null);
});
