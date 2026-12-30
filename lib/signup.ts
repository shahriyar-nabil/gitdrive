// Adds the account only while no account exists, unless sign-up is opened. One statement, so two
// people signing up at once cannot both become the first.
export const INSERT_USER = `INSERT INTO users (id, email, password)
  SELECT ?, ?, ? WHERE ? = 1 OR NOT EXISTS (SELECT 1 FROM users)
  ON CONFLICT (email) DO NOTHING`;
