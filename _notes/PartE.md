Now answer these without looking back at your code:
1. What are the three main invariants your implementation protects?
  uniqueness (to not have the same user regiostrated twice in the same course), atomicity (dont leave half transaction complketed), check (to ensure that there are no more people than the limit)

2. Explain exactly how two users competing for the final workshop spot could fail in an unsafe implementation.
  in an unsafe implementation, 2 users could end up being registered despite having only one available spot

3. Why did you use an atomic conditional UPDATE for registered_count instead of SELECT ... FOR UPDATE?
  because the condition was simple to express, so its better that way because you dont block a row for this

4. Why is UNIQUE (workshop_id, user_id) necessary, and why is a normal application-level check not enough?
  i mean, if you dont have unique you can still use the select for update and block the row, but this will decrease throughpuit and increase latency. usin the unique, you dont have to do this

5. Why must the insert, credit deduction, and capacity increment be in the same transaction?
  because the deduction must be valid only if the other 2 are and vice versa (all 3 needs do be valid or none succeed)

6. Suppose the application is running on five Node.js instances. Why does your solution still work?
  because its not dependent on the connection each request uses... the only thing that matters is that the transaction use the same one

7. What trade-off or operational cost does your approach introduce?
  you could have queries ran withoout necessity, because a business rule could be violated at the end of it and all queries ran before woulld be unecessary (it will have to run again)

8. What do your four integration tests prove about correctness, and what do they not prove?
  it ensures that the transaction happens as a whole or nothing, that the subscriptions does not exceeds capacity, dont have more than 1 subscripiot for the same user in the same course




  Repair checkpoint
I only want you to redo three questions before we finish Part E:

1. State the three business invariants without naming SQL mechanisms.
not allow same user for same course twice
not exceding the capcity of the course
not deduct from a user if the process is not complete

4. Why is UNIQUE(workshop_id, user_id) safer than doing:
SELECT registration
if none:
    INSERT registration
Also explain why SELECT ... FOR UPDATE is awkward when the row you want to protect does not exist yet.
you dont have the row to protect (insert, not update)
you dont lock the row with select ... for upodate
you dont read and then insert, possibly missing some changes in between

6. Why does this design remain correct with five separate Node.js instances processing requests concurrently?
because all of them connects to the same database and it has the final say (what about with multiple dtaabase instances?)