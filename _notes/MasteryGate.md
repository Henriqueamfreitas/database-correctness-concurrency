1. A service does:
SELECT stock
if stock >= 1:
    UPDATE stock = stock - 1

Two requests run concurrently. What can go wrong, and what is the smallest safe primitive?
you could end up with stock < 1
just do this instead
    UPDATE stock = stock - 1
    where id = $1
    and stock >= 1:


2. Why does a transaction guarantee atomicity but not automatically prevent every race condition?
a transaction ensures that either everything inside happens successfully or nothing does
it wont prevent again concurrent requests alone 


3. What is the difference between:
UNIQUE: ensures that there is only that value (or combination of it) inside a table (unique username for example);
CHECK: ensure some business rule based on one row alone (balance >= 0 for example)
atomic conditional UPDATE 
  it does not make other requests wait; usefull when the conditions for update are simple and can be expressed in one select
  the decision usually is between them or select ... for update
SELECT ... FOR UPDATE
  it can make other requests wait
  usefull when there are too many conditions and too many actions that needs to happen with the selected value
optimistic version check
  you only let the update from the request wit the correct version... you do not make others wait
  you may run unecessary queries
  the decision usually is between them or select ... for update
Serializable
  you define an order for locking rows in order to prevent row locking in a loop (deadlock)


4. Transaction A locks row 1, then wants row 2.
Transaction B locks row 2, then wants row 1.
What happened, what SQLSTATE do you expect, and how should the application recover?
this happened row locking in a loop (deadlock, 40P01)
it should retry the whole transaction


5. At Read Committed, A reads 100, B changes it to 200 and commits, then A reads again. What can A see?
What changes under Repeatable Read?
  In the first case, A still reads 100
  in the second one, A reads B


6. Two people edit the same profile for 10 minutes. Why would you usually prefer optimistic concurrency over holding a database lock?
  you dont leave a database connection open for too long


7. Give one example where UNIQUE alone is sufficient, and one where it is not sufficient.
  sufficient: unique email in column email of table user


8. Which of these should normally be retried automatically?
23505: unique. no retry, because it probably wont changeanything between the retries
40P01: it should be retried automaitcally, but it acctually should be used a rule to lokcing in the same order for all requests
40001: it shoudl retry... it just happend that some other request was faster, so you needto retry
Explain why.


9. Your app runs on 10 Node instances. Why is an in-memory mutex in one Node process usually insufficient for protecting a shared database invariant?
  i dont really know what is this term in-memory mutex, but the best way of protecting is on the database, because it has the final say over the n node instances it may have


10. One final design question:
You have a team with a maximum of 5 members, but there is no counter row. Each member is stored as a separate row. Two transactions concurrently try to add a fifth member.
What primitive would you choose and why?
if there was a counter_row -> check
you cannot use select ... for update nor atomic conditional update because its an isnert
unique does not fit in htere
optimisict concurrecny... if you dont have a counter, you obvioulsy dont have a version column
probably the serialibzle




A. Transaction A uses Read Committed:
A: BEGIN
A: SELECT balance → 100

B: UPDATE balance → 200
B: COMMIT

A: SELECT balance → ?

What does A see?
200
Then answer the same scenario under Repeatable Read.
100


B. In one sentence each, explain the difference:
Serializable
Consistent lock ordering
the second one is when you define an order for locking the rows for every request
the serializble is usefull basically when you need an atomic conditional update/select ... for update in an insert

C. A concert has 100 seats, represented only as 100 separate booking rows. There is no counter row.
Why can't:
UNIQUE(user_id)

or some other simple UNIQUE constraint enforce:
“No more than 100 bookings”?
becasue the unique only see if the value trying to be inserted already exists; it dos not make calculations to take a decision

What kind of invariant is this?
serializible




Answer these two sentences only:

1.
A hospital must always have at least one doctor on call. Doctors are separate rows. Two transactions concurrently try to take the last two doctors off call.
What is the invariant, and what primitive would you choose?
primitive: serializible
invaraint: doctors on call can never be less than one

2. Complete these exactly in your own words:
Serializable is used to verify if the insert that happended can be confirmed based on other requetss.

Consistent lock ordering is used to prevent deadlock.