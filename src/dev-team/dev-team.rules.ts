/** Pure rules of the development team document (unit-tested in test/unit/dev-team.test.ts). */

export interface DevMemberInput {
  id: string;
  group: string;
  nameAr?: string;
  nameEn?: string;
  roleAr?: string;
  roleEn?: string;
  bioAr?: string;
  bioEn?: string;
  studentId?: string;
  dept?: string;
  color?: string;
  links?: { type: string; value?: string; label?: string }[];
}

export interface DevMember {
  id: string;
  group: string;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  bioAr: string;
  bioEn: string;
  studentId: string;
  dept: string;
  color: string;
  links: { type: string; value: string; label: string }[];
}

/** Keeps only the known fields, trimmed; one name is enough (it is shown in both languages). */
export function cleanMember(m: DevMemberInput): DevMember {
  const s = (v?: string) => (v ?? '').trim();
  const nameAr = s(m.nameAr), nameEn = s(m.nameEn);
  return {
    id: m.id,
    group: m.group,
    nameAr: nameAr || nameEn,
    nameEn: nameEn || nameAr,
    roleAr: s(m.roleAr),
    roleEn: s(m.roleEn),
    bioAr: s(m.bioAr),
    bioEn: s(m.bioEn),
    studentId: s(m.studentId),
    dept: s(m.dept),
    color: m.color ?? 'teal',
    links: (m.links ?? []).map((l) => ({ type: l.type, value: s(l.value), label: s(l.label) })).filter((l) => l.value !== ''),
  };
}

/** 'duplicate_id' or 'name_required' when the list cannot be saved, otherwise null. */
export function checkMembers(members: DevMember[]): 'duplicate_id' | 'name_required' | null {
  const ids = new Set<string>();
  for (const m of members) {
    if (ids.has(m.id)) return 'duplicate_id';
    ids.add(m.id);
    if (!m.nameAr && !m.nameEn) return 'name_required';
  }
  return null;
}
