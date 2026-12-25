CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE users(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE, name text NOT NULL,
 password text NOT NULL, phone text, active boolean NOT NULL DEFAULT true, verified boolean NOT NULL DEFAULT false,
 onboarded boolean NOT NULL DEFAULT false, created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE roles(code text PRIMARY KEY CHECK(code IN ('TENANT','LANDLORD','ADMIN')));
INSERT INTO roles VALUES ('TENANT'),('LANDLORD'),('ADMIN');
CREATE TABLE user_roles(user_id uuid REFERENCES users,role text REFERENCES roles,PRIMARY KEY(user_id,role));
CREATE TABLE refresh_sessions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users,
 family uuid NOT NULL, digest text NOT NULL UNIQUE, expires timestamptz NOT NULL, revoked timestamptz, created timestamptz NOT NULL DEFAULT now());
CREATE INDEX ON refresh_sessions(user_id,revoked);
CREATE INDEX ON refresh_sessions(family);
CREATE TABLE tokens(digest text PRIMARY KEY,user_id uuid NOT NULL REFERENCES users,kind text NOT NULL,expires timestamptz NOT NULL);
CREATE TABLE landlord_profiles(user_id uuid PRIMARY KEY REFERENCES users,display text NOT NULL,state text NOT NULL DEFAULT 'PENDING' CHECK(state IN ('PENDING','VERIFIED','REJECTED','SUSPENDED')));
CREATE TABLE universities(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL UNIQUE,aliases text[] NOT NULL DEFAULT '{}',demo boolean NOT NULL DEFAULT false);
CREATE TABLE campuses(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),university_id uuid NOT NULL REFERENCES universities, name text NOT NULL,address text NOT NULL,source text NOT NULL,verified boolean NOT NULL DEFAULT false,updated timestamptz NOT NULL DEFAULT now(),UNIQUE(university_id,name));
CREATE TABLE campus_locations(campus_id uuid PRIMARY KEY REFERENCES campuses,lon double precision NOT NULL CHECK(abs(lon)<=180),lat double precision NOT NULL CHECK(abs(lat)<=90),
 point geography(Point,4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lon,lat),4326)::geography) STORED);
CREATE INDEX ON campus_locations USING gist(point);
CREATE TABLE preferences(user_id uuid PRIMARY KEY REFERENCES users,criteria jsonb NOT NULL);
CREATE TABLE properties(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid NOT NULL REFERENCES landlord_profiles, name text NOT NULL,address text NOT NULL,city text NOT NULL,district text NOT NULL,description text NOT NULL DEFAULT '',rules text NOT NULL DEFAULT '',amenities text[] NOT NULL DEFAULT '{}',deleted timestamptz,created timestamptz DEFAULT now() NOT NULL);
CREATE INDEX ON properties(owner);
CREATE TABLE property_locations(property_id uuid PRIMARY KEY REFERENCES properties,lon double precision NOT NULL CHECK(abs(lon)<=180),lat double precision NOT NULL CHECK(abs(lat)<=90),
 point geography(Point,4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(round(lon::numeric,3)::float8,round(lat::numeric,3)::float8),4326)::geography) STORED);
CREATE INDEX ON property_locations USING gist(point);
CREATE TABLE rooms(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),property_id uuid NOT NULL REFERENCES properties,code text NOT NULL,kind text NOT NULL,area numeric(7,2) NOT NULL CHECK(area>0),rent int NOT NULL CHECK(rent>0),deposit int CHECK(deposit>=0),status text NOT NULL DEFAULT 'AVAILABLE' CHECK(status IN ('AVAILABLE','MAINTENANCE','OCCUPIED','UNAVAILABLE')),deleted timestamptz);
CREATE UNIQUE INDEX room_code ON rooms(property_id,lower(code)) WHERE deleted IS NULL;
CREATE TABLE amenities(code text PRIMARY KEY,label text NOT NULL);
CREATE TABLE room_amenities(room_id uuid REFERENCES rooms,code text REFERENCES amenities,PRIMARY KEY(room_id,code));
CREATE TABLE pricing_details(room_id uuid PRIMARY KEY REFERENCES rooms,electricity int,water int,internet int,parking int,management int,other int,CHECK(least(electricity,water,internet,parking,management,other)>=0));
CREATE TABLE listings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),room_id uuid NOT NULL REFERENCES rooms,slug text NOT NULL UNIQUE,title text NOT NULL,description text NOT NULL, state text NOT NULL DEFAULT 'DRAFT' CHECK(state IN ('DRAFT','PENDING','PUBLISHED','REJECTED','PAUSED','ARCHIVED')),
 available date NOT NULL DEFAULT current_date, updated timestamptz NOT NULL DEFAULT now(),verified_at timestamptz, demo boolean NOT NULL DEFAULT false,source text NOT NULL DEFAULT 'OWNER',views int NOT NULL DEFAULT 0,reason text);
CREATE UNIQUE INDEX current_listing ON listings(room_id) WHERE state!='ARCHIVED';
CREATE INDEX ON listings(state,updated DESC);
CREATE INDEX ON listings USING gin(title gin_trgm_ops);
CREATE INDEX ON listings USING gin(to_tsvector('simple',title||' '||description));
CREATE TABLE listing_media(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),listing_id uuid NOT NULL REFERENCES listings,position int NOT NULL CHECK(position>=0),url text NOT NULL,UNIQUE(listing_id,position));
CREATE TABLE favorites(user_id uuid REFERENCES users, listing_id uuid REFERENCES listings,collection text NOT NULL DEFAULT 'Yêu thích', created timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,listing_id));
CREATE TABLE comparison(user_id uuid REFERENCES users,listing_id uuid REFERENCES listings,PRIMARY KEY(user_id,listing_id));
CREATE TABLE recent(user_id uuid REFERENCES users,listing_id uuid REFERENCES listings,seen timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,listing_id));
CREATE TABLE searches(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users,criteria jsonb NOT NULL,saved boolean NOT NULL DEFAULT false, enabled boolean NOT NULL DEFAULT true,created timestamptz NOT NULL DEFAULT now());
CREATE INDEX ON searches(user_id,created DESC);
CREATE TABLE slots(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), room_id uuid NOT NULL REFERENCES rooms,starts timestamptz NOT NULL,ends timestamptz NOT NULL,CHECK(ends>starts),UNIQUE(id,room_id),EXCLUDE USING gist(room_id WITH =,tstzrange(starts,ends,'[)') WITH &&));
CREATE TABLE appointments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),slot_id uuid NOT NULL REFERENCES slots,tenant uuid NOT NULL REFERENCES users,listing_id uuid NOT NULL REFERENCES listings,status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','CONFIRMED','REJECTED','CANCELLED','COMPLETED','NO_SHOW')),created timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX one_visit ON appointments(slot_id) WHERE status IN ('PENDING','CONFIRMED','COMPLETED','NO_SHOW');
CREATE INDEX ON appointments(tenant,created);
CREATE TABLE conversations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant uuid NOT NULL REFERENCES users,listing_id uuid NOT NULL REFERENCES listings,blocked_by uuid REFERENCES users,updated timestamptz NOT NULL DEFAULT now(),UNIQUE(tenant,listing_id));
CREATE TABLE messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id uuid NOT NULL REFERENCES conversations,sender uuid NOT NULL REFERENCES users,body text NOT NULL,created timestamptz NOT NULL DEFAULT now(),read_at timestamptz);
CREATE INDEX ON messages(conversation_id,created);
CREATE TABLE contracts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),room_id uuid NOT NULL REFERENCES rooms,tenant uuid NOT NULL REFERENCES users,rent int NOT NULL CHECK(rent>0),deposit int NOT NULL CHECK(deposit>=0),starts date NOT NULL,ends date NOT NULL,terms text NOT NULL,fees int NOT NULL DEFAULT 0 CHECK(fees>=0),status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PENDING_ACCEPTANCE','ACTIVE','EXPIRED','TERMINATED','CANCELLED')),created timestamptz NOT NULL DEFAULT now(),CHECK(ends>=starts),EXCLUDE USING gist(room_id WITH =,daterange(starts,ends,'[]') WITH &&) WHERE(status='ACTIVE'));
CREATE INDEX ON contracts(tenant);
CREATE TABLE invoices(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),contract_id uuid NOT NULL REFERENCES contracts,period date NOT NULL,due date NOT NULL,discount int NOT NULL DEFAULT 0 CHECK(discount>=0),total bigint NOT NULL CHECK(total>=0),status text NOT NULL DEFAULT 'UNPAID' CHECK(status IN ('DRAFT','UNPAID','PARTIALLY_PAID','PAID','OVERDUE','CANCELLED')),created timestamptz NOT NULL DEFAULT now(),UNIQUE(contract_id,period),CHECK(EXTRACT(day FROM period)=1));
CREATE TABLE invoice_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),invoice_id uuid NOT NULL REFERENCES invoices,label text NOT NULL,amount bigint NOT NULL CHECK(amount>=0));
CREATE TABLE meter_readings(invoice_id uuid REFERENCES invoices,unit text CHECK(unit IN ('KWH','M3')),previous int NOT NULL CHECK(previous>=0),current_value int NOT NULL,rate int NOT NULL CHECK(rate>=0),PRIMARY KEY(invoice_id,unit),CHECK(current_value>=previous));
CREATE TABLE payments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),invoice_id uuid NOT NULL REFERENCES invoices,amount bigint NOT NULL CHECK(amount>0),recorded_by uuid NOT NULL REFERENCES users,reference text NOT NULL,created timestamptz NOT NULL DEFAULT now(),UNIQUE(invoice_id,reference));
CREATE TABLE reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant uuid NOT NULL REFERENCES users,listing_id uuid NOT NULL REFERENCES listings,rating int NOT NULL CHECK(rating BETWEEN 1 AND 5),owner_rating int NOT NULL CHECK(owner_rating BETWEEN 1 AND 5),body text NOT NULL,status text NOT NULL DEFAULT 'PENDING',created timestamptz NOT NULL DEFAULT now(),UNIQUE(tenant,listing_id));
CREATE TABLE reports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),reporter uuid NOT NULL REFERENCES users,listing_id uuid NOT NULL REFERENCES listings,reason text NOT NULL,status text NOT NULL DEFAULT 'OPEN',created timestamptz NOT NULL DEFAULT now());
CREATE TABLE notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users,body text NOT NULL,seen boolean NOT NULL DEFAULT false,created timestamptz NOT NULL DEFAULT now(),dedup text,UNIQUE(user_id,dedup));
CREATE INDEX ON notifications(user_id,created DESC);
CREATE TABLE notification_preferences(user_id uuid PRIMARY KEY REFERENCES users,enabled boolean NOT NULL DEFAULT true);
CREATE TABLE ai_conversations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users,title text NOT NULL,criteria jsonb NOT NULL DEFAULT '{}',updated timestamptz NOT NULL DEFAULT now());
CREATE TABLE ai_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id uuid NOT NULL REFERENCES ai_conversations ON DELETE CASCADE,question text NOT NULL,answer text NOT NULL,ids uuid[] NOT NULL,created timestamptz NOT NULL DEFAULT now());
CREATE TABLE ai_tool_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tool text NOT NULL,elapsed int NOT NULL,success boolean NOT NULL,created timestamptz NOT NULL DEFAULT now());
CREATE TABLE listing_embeddings(listing_id uuid PRIMARY KEY REFERENCES listings,embedding vector(1536) NOT NULL,model text NOT NULL,updated timestamptz NOT NULL DEFAULT now());
CREATE TABLE audit_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor uuid REFERENCES users,action text NOT NULL,target uuid NOT NULL,created timestamptz NOT NULL DEFAULT now());
CREATE TABLE imports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid NOT NULL REFERENCES users,source text NOT NULL,digest text NOT NULL,status text NOT NULL,errors jsonb NOT NULL DEFAULT '[]',created timestamptz NOT NULL DEFAULT now(),UNIQUE(owner,digest));
CREATE VIEW public_inventory AS SELECT l.*,p.owner,p.city,p.district,p.name AS property,p.rules,r.area,r.kind,r.deposit,r.rent,r.status,h.display,ST_X(g.point::geometry) AS lon,ST_Y(g.point::geometry) AS lat,g.point,
 ARRAY(SELECT url FROM listing_media WHERE listing_id=l.id ORDER BY position) AS photos,
 ARRAY(SELECT code FROM room_amenities WHERE room_id=r.id ORDER BY code) || p.amenities AS amenities,
 f.electricity,f.water,f.internet,f.parking,f.management,f.other
 FROM listings l JOIN rooms r ON l.room_id=r.id JOIN properties p ON p.id=r.property_id JOIN landlord_profiles h ON h.user_id=p.owner JOIN users u ON u.id=p.owner JOIN property_locations g ON g.property_id=p.id LEFT JOIN pricing_details f ON f.room_id=r.id
 WHERE l.state='PUBLISHED' AND r.status='AVAILABLE' AND p.deleted IS NULL AND r.deleted IS NULL AND h.state='VERIFIED' AND u.active AND l.updated>now()-interval '30 days';
