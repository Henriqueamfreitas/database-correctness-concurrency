import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { registerWorkshop } from "../src/FinalAssessment";

const pool = new Pool({
  host: '127.0.0.1',
  port: 55432,
  user: 'course',
  password: 'course',
  database: 'concurrency_course',
})


describe('registerWorkshop', () => {
  beforeAll(async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS workshops (
        id SERIAL PRIMARY KEY,
        capacity INT NOT NULL,
        registered_count INT NOT NULL DEFAULT 0,

        CONSTRAINT check_registered_count
          CHECK (registered_count >= 0),

        CONSTRAINT check_capacity_vs_registered
          CHECK (registered_count <= capacity),

        CONSTRAINT check_capacity
          CHECK (capacity > 0)
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        credits INT NOT NULL,

        CONSTRAINT check_credits
          CHECK (credits >= 0)
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS registrations (
        id SERIAL PRIMARY KEY,
        workshop_id INT NOT NULL,
        user_id INT NOT NULL,

        CONSTRAINT fk_registration_workshop
          FOREIGN KEY (workshop_id)
          REFERENCES workshops(id),

        CONSTRAINT fk_registration_user
          FOREIGN KEY (user_id)
          REFERENCES users(id),

        CONSTRAINT uq_registration_workshop_user
          UNIQUE (workshop_id, user_id)
      );
    `)


  })

  beforeEach(async () => {
    await pool.query(`TRUNCATE workshops, users, registrations`)
    await pool.query(`INSERT INTO users (id, credits) VALUES (1, 100)`)
    await pool.query(`INSERT INTO users (id, credits) VALUES (2, 90)`)
    await pool.query(`INSERT INTO workshops (id, capacity, registered_count) VALUES (1, 5, 4)`)
    await pool.query(`INSERT INTO workshops (id, capacity, registered_count) VALUES (2, 3, 2)`)
  })

  it('successful registration', async () => {
    const originalCredits = await pool.query(`SELECT credits FROM users WHERE id = 1`)
    const originalRegisteredCount = await pool.query(`SELECT registered_count FROM workshops WHERE id = 1`)
    await registerWorkshop({ pool, user_id: 1, workshop_id: 1 })
    const registrations = await pool.query(`SELECT count(id) FROM registrations`)
    expect(Number(registrations.rows[0].count)).toBe(1)

    const postCredits = await pool.query(`SELECT credits FROM users WHERE id = 1`)
    expect(Number(postCredits.rows[0].credits)).toBe(Number(originalCredits.rows[0].credits) - 60)

    const postRegisteredCount = await pool.query(`SELECT registered_count FROM workshops WHERE id = 1`)
    expect(Number(postRegisteredCount.rows[0].registered_count)).toBe(Number(originalRegisteredCount.rows[0].registered_count) + 1)
  })

  it('Two different users compete for the final spot', async () => {
    const results = await Promise.allSettled([
      registerWorkshop({ pool, user_id: 1, workshop_id: 1 }),
      registerWorkshop({ pool, user_id: 2, workshop_id: 1 })
    ])

    expect(results.filter((r: any) => r.status === 'fulfilled').length).toBe(1)
    expect(results.filter((r: any) => r.status === 'rejected').length).toBe(1)

    const postRegistrations = await pool.query(`SELECT count(id) FROM registrations`)
    expect(Number(postRegistrations.rows[0].count)).toBe(1)

    const registered_count = await pool.query(`SELECT registered_count FROM workshops WHERE id = 1`)
    expect(Number(registered_count.rows[0].registered_count)).toBe(5)

    const user1Credits = await pool.query(`SELECT credits FROM users WHERE id = 1`)
    const user2Credits = await pool.query(`SELECT credits FROM users WHERE id = 2`)
    expect(Number(user1Credits.rows[0].credits) + Number(user2Credits.rows[0].credits)).toBe(130)

    expect(
      results.filter(
        (r: any) =>
          r.status === 'rejected' &&
          r.reason?.message?.includes('Failed to increment registered count')
      ).length
    ).toBe(1)
  })

  it('Same user sends two concurrent requests for the same workshop', async () => {
    const originalCredits = await pool.query(`SELECT credits FROM users WHERE id = 1`)

    const results = await Promise.allSettled([
      registerWorkshop({ pool, user_id: 1, workshop_id: 1 }),
      registerWorkshop({ pool, user_id: 1, workshop_id: 1 })
    ])
    // only one registration persists
    expect(results.filter((r: any) => r.status === 'fulfilled').length).toBe(1)
    expect(results.filter((r: any) => r.status === 'rejected').length).toBe(1)

    // credits are deducted once
    const postCredits = await pool.query(`SELECT credits FROM users WHERE id = 1`)
    expect(Number(postCredits.rows[0].credits)).toBe(Number(originalCredits.rows[0].credits) - 60)

    // capacity is consumed once
    const registered_count = await pool.query(`SELECT registered_count FROM workshops WHERE id = 1`)
    expect(Number(registered_count.rows[0].registered_count)).toBe(5)

    // loser becomes AlreadyRegistered
    const registrations = await pool.query(`
      SELECT COUNT(*)
      FROM registrations
      WHERE workshop_id = 1
        AND user_id = 1
    `)

    expect(Number(registrations.rows[0].count)).toBe(1)

    expect(
      results.filter(
        (r: any) =>
          r.status === 'rejected' &&
          r.reason?.message?.includes(
            'User is already registered for this workshop'
          )
      ).length
    ).toBe(1)

  })

  it('Same user concurrently registers for two different workshops with only 90 credits', async () => {
    const originalCredits = await pool.query(`SELECT credits FROM users WHERE id = 2`)

    // exactly one succeeds
    const results = await Promise.allSettled([
      registerWorkshop({ pool, user_id: 2, workshop_id: 1 }),
      registerWorkshop({ pool, user_id: 2, workshop_id: 2 })
    ])
    // only one registration persists
    expect(results.filter((r: any) => r.status === 'fulfilled').length).toBe(1)
    expect(results.filter((r: any) => r.status === 'rejected').length).toBe(1)
    const registrations = await pool.query(`
      SELECT COUNT(*)
      FROM registrations
      WHERE user_id = 2
    `)

    expect(Number(registrations.rows[0].count)).toBe(1)
    // exactly one fails as InsufficientCredits
    expect(results.filter((r: any) => (r.reason?.message)?.includes('Failed to deduct credits')).length).toBe(1)

    // final credits = 30
    const postCredits = await pool.query(`SELECT credits FROM users WHERE id = 2`)
    expect(Number(postCredits.rows[0].credits)).toBe(Number(originalCredits.rows[0].credits) - 60)
    // never -30
  })
})