Database state:
workshops
- id
- capacity
- registered_count

users
- id
- credits

registrations
- id
- workshop_id
- user_id

Initial state:
Workshop 1
capacity = 2
registered_count = 1

User 10
credits = 100

Registration price = 60 credits

Two requests for the same user and workshop may arrive concurrently from different Node instances.

At the same time, another user might also try to claim the last workshop spot.

Business rules
- registered_count must never exceed capacity.
- A user's credits must never become negative.
- A user may register for the same workshop at most once.
- Registration succeeds only if:
  - there is still workshop capacity;
  - the user has at least 60 credits;
  - the user is not already registered.
- If any part fails, nothing should persist.
- Expected conflicts should become normal business outcomes rather than generic 500 errors.
- The solution must work with multiple application instances.


Answer these first:
1. List the database invariants you need to preserve.
  rule (i forgot the name) registered_count <= capacity
  rule (i forgot the name) credits >= 0
  uniqueness (workshop_id,user_id)


2. Describe at least two different concurrent failure scenarios that a naive implementation could produce.
  user has only 90 credits, but send 2 concurrent requests for different courses. it should allow just one registration, but it could allow both, leaving the user credits with -30.
  course has only one remaining subscripition (capacity 3, registered_count 2) and 2 concurrent requests for the same course gets approved


3. Which primitive or combination of primitives would you choose?
  transaction
  select ... for update

4. Which invariant(s) would you encode directly as database constraints?
  rule (i forgot the name) registered_count <= capacity
  rule (i forgot the name) credits >= 0
  uniqueness (workshop_id,user_id)

5. Which part, if any, could use an atomic conditional UPDATE?
  this is my mental model, but im still not sure if atomic condtional update would be enough here
  begin
    insert into registrations workshop_id = :workshop_id and user_id = :user_id; ; (since there is this invariant  uniqueness (workshop_id,user_id), if it fails, it would fail the insert and fall roll it back).. of course, im responsilbe for handling the rollback part

    select ... for update from users where 1=1 and id = :id and credits >= 60; other - rollback

    select ... for update from workshops where id = :id and capacity >= registered_count + 1; other - rollback

  commit
  
6. Where do you need a transaction, and why?
  you need a transaction for the process of ensuring these comnditions registered_count must never exceed capacity.
A user's credits must never become negative.
A user may register for the same workshop at most once. and inseting/updating it. you need it because of the business rule:If any part fails, nothing should persist.

7. Would you use SELECT ... FOR UPDATE anywhere? Defend your answer.
  i keep my answer as in 5

8. What should happen if:
   - workshop capacity is exhausted; return to the user that there are no longer spots available
   - credits are insufficient; return to the user that he does not have enough funds
   - the user is already registered? return to the user that he has already been registered in this course

9. What should your integration tests prove?
  2 concurrent requests of different users for the same course
    registered_count = capacity
    one update - one row
    other update 0 rows

  2 concurrent requests of the same users for the same course
    update returning 0 rows
    
  user with insuficient funds
    update returning 0 rows
    
