-- Blind Beer Tasting: initial schema.
-- Grades are stored as integer tenths (0..50) to avoid floating-point issues.

CREATE TABLE games (
  id                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  join_code         text        NOT NULL UNIQUE,
  status            text        NOT NULL DEFAULT 'lobby'
                                CHECK (status IN ('lobby', 'tasting', 'revealed')),
  host_mode         text        NOT NULL CHECK (host_mode IN ('knows', 'blind')),
  host_rates        boolean     NOT NULL DEFAULT false,
  -- Stored in plain text (unlike player tokens) because the host must be able to
  -- re-display the pourer link. Only exists in 'blind' mode.
  pourer_token      text        UNIQUE,
  created_at        timestamptz NOT NULL DEFAULT now(),
  started_at        timestamptz,
  revealed_at       timestamptz,
  CHECK ((host_mode = 'blind') = (pourer_token IS NOT NULL))
);

CREATE TABLE beers (
  -- Random UUIDs (never serial): ids must not reveal entry order. Players never receive beer ids.
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id     uuid        NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  name        text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  number      smallint    CHECK (number BETWEEN 1 AND 30),
  created_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- Deferrable so renumbering/shuffling in a single UPDATE is checked at statement end.
  CONSTRAINT beers_game_number_uq UNIQUE (game_id, number) DEFERRABLE INITIALLY IMMEDIATE
);
CREATE UNIQUE INDEX beers_game_name_uq ON beers (game_id, lower(name));

CREATE TABLE players (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id     uuid        NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  nickname    text        NOT NULL CHECK (char_length(nickname) BETWEEN 1 AND 24),
  -- SHA-256 (hex) of the bearer token; the raw token is never stored.
  token_hash  text        NOT NULL UNIQUE,
  is_host     boolean     NOT NULL DEFAULT false,
  done_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX players_game_nickname_uq ON players (game_id, lower(nickname));
CREATE UNIQUE INDEX players_one_host_uq ON players (game_id) WHERE is_host;

CREATE TABLE grades (
  player_id     uuid        NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  beer_id       uuid        NOT NULL REFERENCES beers(id) ON DELETE CASCADE,
  score_tenths  smallint    NOT NULL CHECK (score_tenths BETWEEN 0 AND 50),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, beer_id)
);
CREATE INDEX grades_beer_idx ON grades (beer_id);
