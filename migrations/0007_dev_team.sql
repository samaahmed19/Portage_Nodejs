-- Phase 7 (from CS Gawda's "Development team" page): the team behind the app, editable by the platform owner.
-- Platform-wide and public (shown on the sign-in page before anyone signs in), so like the catalog it has no
-- center_id: it holds no center or child data, only what the team chose to publish about itself.
-- One row holds the whole document (order, groups, names, roles, bios, colours, contact links); member photos
-- live on disk under uploads/dev-team and are referenced here by member id.

CREATE TABLE dev_team (
  id          smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  members     jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(members) = 'array'),
  version     integer NOT NULL DEFAULT 1,
  updated_by  uuid REFERENCES users (id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE dev_team_photos (
  member_id   text PRIMARY KEY CHECK (member_id ~ '^[a-z0-9-]{1,40}$'),
  photo_path  text NOT NULL,
  version     integer NOT NULL DEFAULT 1,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- The team as it was hard-coded in the app until phase 6.
INSERT INTO dev_team (id, members) VALUES (1, $json$[
  {"id":"reham","group":"supervisor","nameAr":"د. ريهام حسين جبر","nameEn":"Dr. Reham Hussein Gabr","roleAr":"المشرفة","roleEn":"Supervisor","bioAr":"","bioEn":"","studentId":"","dept":"","color":"teal","links":[]},
  {"id":"mahmoud","group":"co_supervisor","nameAr":"م. محمود حماد","nameEn":"Eng. Mahmoud Hammad","roleAr":"مشرف مساعد","roleEn":"Co-supervisor","bioAr":"","bioEn":"","studentId":"","dept":"","color":"sea","links":[]},
  {"id":"shaimaa","group":"co_supervisor","nameAr":"م. شيماء أنور","nameEn":"Eng. Shaimaa Anwar","roleAr":"مشرفة مساعدة","roleEn":"Co-supervisor","bioAr":"","bioEn":"","studentId":"","dept":"","color":"sea","links":[]},
  {"id":"sama","group":"student","nameAr":"سما أحمد محمد عبد الكريم","nameEn":"Sama Ahmed Mohamed Abdelkarim","roleAr":"","roleEn":"","bioAr":"","bioEn":"","studentId":"23012612","dept":"CS","color":"teal","links":[]},
  {"id":"dina","group":"student","nameAr":"دينا رجب السيد","nameEn":"Dina Ragab Elsayed","roleAr":"","roleEn":"","bioAr":"","bioEn":"","studentId":"23014889","dept":"CS","color":"sun","links":[]},
  {"id":"nouran","group":"student","nameAr":"نوران مشهور داهش","nameEn":"Nouran Mashhour Dahesh","roleAr":"","roleEn":"","bioAr":"","bioEn":"","studentId":"23016247","dept":"CS","color":"sage","links":[]},
  {"id":"mariam","group":"student","nameAr":"مريم محمد عبد اللطيف عيطة","nameEn":"Mariam Mohamed Abdellatif Eita","roleAr":"","roleEn":"","bioAr":"","bioEn":"","studentId":"23012683","dept":"CS","color":"sea","links":[]},
  {"id":"doaa","group":"student","nameAr":"دعاء هشام أحمد","nameEn":"Doaa Hesham Ahmed","roleAr":"","roleEn":"","bioAr":"","bioEn":"","studentId":"23013233","dept":"CS","color":"sand","links":[]},
  {"id":"karl","group":"student","nameAr":"كارل رامي سعد","nameEn":"Karl Ramy Saad","roleAr":"","roleEn":"","bioAr":"","bioEn":"","studentId":"23110164","dept":"CS","color":"teal","links":[]},
  {"id":"fady","group":"student","nameAr":"فادي فتحي بحيري","nameEn":"Fady Fathy Beheiry","roleAr":"","roleEn":"","bioAr":"","bioEn":"","studentId":"23014845","dept":"IS","color":"sun","links":[]},
  {"id":"mohamed","group":"student","nameAr":"محمد عادل عبده عبد اللطيف بدر","nameEn":"Mohamed Adel Abdo Abdellatif Badr","roleAr":"","roleEn":"","bioAr":"","bioEn":"","studentId":"23013272","dept":"CS","color":"sage","links":[]}
]$json$::jsonb);
