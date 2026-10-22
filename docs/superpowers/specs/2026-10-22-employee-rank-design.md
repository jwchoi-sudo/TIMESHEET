# Employee Rank

## Goal

Store one rank on each employee and let the Employee screen assign or change it when an employee is added or edited.

## Ladder

Principal/Junior Partner is the non-equity partner title, one step below Partner. Labels are the title only.

| Rank | Label |
| --- | --- |
| 1 | Partner |
| 2 | Principal/Junior Partner |
| 3 | Director |
| 4 | Senior Manager |
| 5 | Manager |
| 6 | Senior Associate |
| 7 | Staff Associate |

## Behavior

- Persist `rank` as an integer from 1 to 7.
- The add form and the edit modal both require a rank. The server rejects a missing or unknown rank on those saves.
- Active and inactive lists show the title.
- Employees saved before this field existed may keep an empty rank until someone edits them. Deactivate and activate do not require a rank.
- Title text lives in one shared list used by validation and the screen.
