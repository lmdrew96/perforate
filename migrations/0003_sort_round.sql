-- The Sort the mail round a signed-in player is playing, as JSON {cubbies, letters}; NULL when none.
-- The server deals and grades it, and clears it once graded, so a round pays out at most once.
ALTER TABLE players ADD COLUMN sort_round TEXT;
