# Mondays

Homework runs Monday to Sunday (Seoul time). Kids get 5 nights a week, and their stars go back to 0 each Monday.
Every star still counts in their total. On Monday, open **Teacher → your class** and do two things.

## 1. Move on, or stay

The **Target for homework** card shows what the class is practicing and how many weeks it's been on it.

- **Ready for the next step?** Press **Move on to …**. The class moves one step up the ladder, and new nights
  use the new target. The old target keeps coming back as review.
- **Want another week on it?** Do nothing. The class stays on the same target.
- **Need a different target?** Pick one in **Set target…** and press **Set**. Use this to go back a step, or to
  jump ahead.

A night a kid has already opened keeps its questions. The new target shows up from their next night on.

## 2. Copy last week's stars

1. In the class list, press **Copy last week**. It copies each kid's name and last week's stars, one kid per
   line.
2. Paste them into Pokémon Classroom.

If copying doesn't work on your device, select the **Last week** column and copy that instead. Last week's
numbers don't change after Monday starts, so you can do this any time during the week.

## Winter break

During a break, nights mix in more review and less of the current target. To set winter break's dates, paste
this line into the Supabase SQL editor with the first and last day of break (Seoul dates):

```sql
insert into wp_breaks (start_on, end_on) values ('YYYY-MM-DD','YYYY-MM-DD');
```
