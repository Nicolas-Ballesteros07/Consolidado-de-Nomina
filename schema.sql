create table if not exists users (
  id serial primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('admin','empleado')),
  active boolean not null default true
);
create table if not exists clients (
  id serial primary key,
  name text not null unique,
  active boolean not null default true
);
create table if not exists activity_types (
  id serial primary key,
  name text not null unique,
  active boolean not null default true
);
create table if not exists entries (
  id serial primary key,
  user_id int not null references users(id),
  work_date date not null,
  start_time time not null,
  end_time time not null,
  client_id int not null references clients(id),
  activity_type_id int not null references activity_types(id),
  detail text not null default '',
  evidence text not null default '',
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);
insert into activity_types (name) values
  ('Ejecución de nómina'),('Seguridad social'),('Reuniones'),('Correos y consultas'),('Otra')
on conflict do nothing;
alter table entries add column if not exists imported boolean not null default false;
