# Design

Study Runner takes place on a giant desk: a paper road, a cutting mat, books,
pencils, sticky things. The app around the game is the notebook lying on that
desk. Every page should look like it belongs to that one object.

## Principles

1. **Phone first, one thumb.** The main action sits in the lower half, at least
   56 px tall. Anything tappable is at least 44 px.
2. **One loud thing per screen.** One yellow key. Everything else is quiet.
3. **Ruled lines, not boxes.** Lists are rows on ruled paper. No card grids, no
   floating panels with soft shadows, no gradients as decoration.
4. **Say the next step.** "8 cards are due", not "Welcome back".

## Colour

| Name | Hex | Used for |
| --- | --- | --- |
| Paper | `#ffffff` | Pages |
| Ink | `#1d2450` | Text, tab bar |
| Soft ink | `#58608c` | Secondary text |
| Rule | `#cfe3f7` | Ruled lines, dividers |
| Margin | `#ff4d6d` | The red margin line, door A, lives |
| Sun | `#ffb703` | The one main action, door B, coins |
| Blue | `#2d7dff` | Links, focus, door C |
| Mat | `#16734f` | Right answers, goals met |

Colour carries meaning in the game (yellow jump, violet slide, red go round), so
pages never use those three side by side as decoration.

## Type

Aileron throughout (CC0). Weights 400, 700 and 900.

- **Shout**, 900 italic, tight: page titles and big numbers. It leans the way
  the runner runs.
- **Body**, 400 at 16 px or more. Inputs are 16 px so iPhones don't zoom in.
- **Labels**, 700. No all-caps labels.

## Signature parts

- **The notebook page:** white, with one red margin line down the left. Titles
  and rows hang from it.
- **The key:** a solid block with a darker lower edge that presses down when
  touched. Main action only in yellow; secondary ones in white with an ink edge.
- **The week:** seven planner boxes, ticked in pencil green. A forgiven day
  shows a dash rather than a hole.

## Motion

The 3D world supplies the life. Pages hold still, except keys pressing, coins
counting up once after a run, and panels rising from the bottom edge. Everything
respects "reduce motion".

## Words

Short and plain. Buttons say what they do ("Save 12 cards"). Errors say what
happened and what to do. No exclamation marks outside the finish line.
