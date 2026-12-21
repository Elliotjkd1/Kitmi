# Willowbank example for Kitmi

Give your coding agent the prompt in this folder and point it at the extracted example. The example is a design reference, independent of Kitmi. No installation into your repository is required.

## Start here

1. Look at reference/Willowbank.jpg and open reference/Willowbank-3D.html in a browser. Try Studio, Cutaway and steps 10, 16, 30, 43, 56 and 94.
2. Open reference/Willowbank-Guide.pdf. See page 36 for the hinge test, 99 for the studio, and 100–105 for sourcing. The model has 1,084 pieces, 137 element numbers and 94 authored steps. Counts describe this example only.
3. Read reproduce/house.py for the actual procedural construction. The roof mixes 204 narrow slopes with 97 wider ones using seed 171. The two LDraw files show one design in two states.
4. For an edit example, compare examples/Red-Gable.pdf with the original. Only 54 slope colors change. Six replacement step pages and four revised lot totals are enough. The original shopping CSV applies to the original finish.

## Data for the agent

data/Willowbank.kitmi.json is an example interchange format, independent of the current BuildScript schema. Join pieces to elements by elementId, steps to pieces by uid and GLB node extras.piece to the one-based piece number. The authored tray letters reset each step. A null grid marks a mounted part. Resolve its host and retain its exact transform.

The grid uses zero-based minimum x and z in studs, with z increasing toward the front gate. Vertical units are plates. A brick equals three plates. The guide counts columns from the left and rows from the gate starting at 1. For non-mounted pieces, guide column equals x + 1 and row equals 33 − z − d. The LDraw t vector and row-major m matrix are authoritative for closed positions, including side-facing pieces. One stud is 20 LDraw units and one plate is 8. Convert vectors to glTF meters with 0.0004 × [X, −Y, −Z]. Open the wall group by rotating it up to +90 degrees about its local Y axis. Contacts are [later UID, earlier UID, kind, count]. A stud count describes shared stud positions. Hinge and mount records are explicit connections.

Kitmi commit c10bba0 uses whole layer indexes and yaw rotations. Its catalog covers 25 of these 58 shapes after mapping 3040b to 3040. The remaining 33 shapes account for 318 pieces. Preserve special parts, mounting faces, the 25-piece moving group and the original stud geometry if extending the engine. Importing the example as a normal shape script would lose those details. Do not send 1,084 raw transforms to the LLM. Work with feature groups and resolve placements programmatically.

## Optional source replay

From reproduce/ use Python 3.12 in a virtual environment. Install requirements.txt with python -m pip install -r requirements.txt. Run python build.py core for the model data, LDraw states and order files, python build.py model for the GLB and browser viewer, or python build.py all to include the illustrated guide. The latter requires a C++17 compiler such as g++. After a full build, python red_gable.py reproduces the supplement. Outputs go to reproduce/out. The guide uses the supplied studio renders. render.py is an optional Blender 4.3 script to render fresh views, for example blender -b -t 4 -P render.py -- front 1800 32. The PDF layout and cost labels are specific to this model. Recalculate them before adapting the code.

The supplied parts subset, prices and identifiers are a dated snapshot for this example. The US parts estimate of $195.84 includes the separate green baseplate. It excludes tax, shipping, fees, printing and fulfillment. Availability is unconfirmed. Digital grid, connection and hinge checks do not establish clutch, sag or real-world stability. No physical build has been tested. See reference/Credits.txt and the bundled component, font and viewer licenses.
