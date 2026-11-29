"""Week 10 teaching blocks for the T Level OS curriculum generator.

Document changes and use version control, outline maintenance, and explain
the organisational value of the software development lifecycle.

The hub does not run Git. Cards use supplied command output. Commands are
written so they work in Windows Command Prompt or PowerShell.

Methodology selection (Agile, Waterfall, RAD, Lean) belongs in Weeks 13
and 14. Do not add those cards here.
"""


def card(suffix, title, summary, kind, minutes, topics, *blocks, outcomes=None):
    spec = {
        "id": suffix,
        "title": title,
        "summary": summary,
        "type": kind,
        "minutes": minutes,
        "topics": list(topics),
        "blocks": list(blocks),
    }
    if outcomes:
        spec["outcomes"] = list(outcomes)
    return spec


SC = "Single choice"
CL = "Classification"
WR = "Written response"
VC = ["lo1", "w10-version-control"]
MAINT = ["lo1", "w10-maintenance"]
VAL = ["lo1", "w10-sdlc-value"]

STATUS = (
    "Supplied output of git status, run in PowerShell on a staff laptop:\n"
    "On branch main\n"
    "Changes not staged for commit:\n"
    "  modified: register.py\n"
    "no changes added to commit"
)
LOG = (
    "Supplied output of git log --oneline -4:\n"
    "a1c Refuse an empty register submit\n"
    "b20 Show 'Request received' after a saved register\n"
    "c17 Reserve a place only when one remains\n"
    "d04 Add the course choice screen"
)
CONFLICT = (
    "Supplied merge conflict in confirm.py:\n"
    "<<<<<<< HEAD\n"
    "return \"Request received\"\n"
    "=======\n"
    "return \"Saved\"\n"
    ">>>>>>> fix-confirmation"
)


WEEK_10 = {
    "n": 10,
    "title": "Version Control, Maintenance and the Value of the SDLC",
    "wc": "2026-11-16",
    "phase": "analyse-problem",
    "practice": "LO1 / 1.1 — document changes and use version control; outline maintenance and support; explain organisational value of the SDLC",
    "lo_ids": ["lo1"],
    "outcomes": [
        ("w10-version-control", "Document changes and use suitable version control"),
        ("w10-maintenance", "Outline maintenance, support, bug fixing, training and updates"),
        ("w10-sdlc-value", "Explain organisational value and the role of the SDLC"),
    ],
    "lessons": [
        {
            "title": "Lesson 1: Version control as a professional story",
            "summary": "Read supplied Git output, write a commit message, and resolve a printed conflict. The hub does not run Git.",
            "exercises": [
                card("retrieval", "What a change record needs", "List what to write down, then say why history protects the team.", SC, 8, ["Version control"],
                     ("h2", "After behaviour changes"),
                     ("short", "doc", "List three things to record when register behaviour changes.",
                      "1. ... 2. ... 3. ...",
                      "What changed, why, and who needs to know. A file name alone is not enough.", 50),
                     ("single", "q1", "Why does version history protect the Oakfield team?",
                      [("a", "It makes the register run more slowly, which gives tutors time to think"),
                       ("b", "You can see what changed and compare or return to an earlier version when a live bug appears"),
                       ("c", "Version control is only for people writing programs as a hobby"),
                       ("d", "Public sector teams are banned from keeping a history of their code")],
                      "b", "History shows what changed and lets the team compare or recover. It is ordinary professional practice.",
                      "Do not treat history as a hobby or a ban."),
                     outcomes=VC),
                card("main", "A message and a live bug", "Write the commit message, then say what you would look at first.", WR, 12, ["Commit messages"],
                     ("h2", "History is the safety net"),
                     ("short", "commit", "Write a commit message for the change that refuses an empty register submit. Say what and why.",
                      "Message: ...",
                      "A useful message names the behaviour, for example 'Refuse an empty register submit'. 'Update' is not enough.", 40),
                     ("short", "bug", "A live bug marks the wrong learner absent. What should you look at in the history first, and why?",
                      "First: ... Why: ...",
                      "The recent commits that touched attendance. You want the change that could have caused this, not a guess about the logo.", 60),
                     outcomes=VC),
                card("formative", "One reason to keep history", "A single sentence a teammate would accept.", WR, 6, ["Version control"],
                     ("short", "why", "Give one reason version history protects Oakfield when the wrong learner is marked absent.",
                      "Because...",
                      "You can see who changed attendance and what the previous behaviour was.", 40),
                     outcomes=VC),
                card("ex-04", "Local and remote", "Say which copy the team can share.", SC, 5, ["Repositories"],
                     ("single", "where", "A developer commits on their laptop but never sends the commits to the shared repository. What is true?",
                      [("a", "The shared Oakfield repository now contains those commits for every teammate"),
                       ("b", "The commits exist on that laptop only, until they are sent to the remote repository"),
                       ("c", "A local commit deletes the remote repository"),
                       ("d", "Git refuses to run on Windows, so the laptop has no history")],
                      "b", "A commit on the laptop is local. Teammates see it after it is pushed to the remote repository.",
                      "Local and remote are different copies."),
                     outcomes=VC),
                card("ex-05", "Read git status", "The hub is not running Git. Read this output.", WR, 8, ["Git commands"],
                     ("c", "status", "Supplied output", STATUS),
                     ("short", "read", "What does this status tell you, and what command would you run next in PowerShell to stage register.py?",
                      "It says: ... Next command: ...",
                      "The file is modified and not staged. Next is git add register.py. Do not commit before you stage it.", 50),
                     outcomes=VC),
                card("ex-06", "Stage and commit on Windows", "Write the two commands in order.", WR, 6, ["Git commands"],
                     ("short", "cmds", "Write the PowerShell commands to stage register.py and commit it with the message 'Refuse an empty register submit'.",
                      "1. ... 2. ...",
                      "git add register.py then git commit -m \"Refuse an empty register submit\". These commands also work in Command Prompt.", 40),
                     outcomes=VC),
                card("ex-07", "Read the log", "Say what changed most recently.", WR, 6, ["Git log"],
                     ("c", "shown", "Supplied output", LOG),
                     ("short", "log", "Which change is the most recent, and which earlier change introduced the course choice screen?",
                      "Most recent: ... Course choice: ...",
                      "Most recent is 'Refuse an empty register submit'. The course choice screen is the oldest of these four lines.", 40),
                     outcomes=VC),
                card("ex-08", "Which message", "Pick the message a teammate can use.", SC, 5, ["Commit messages"],
                     ("single", "msg", "Which commit message is the most useful?",
                      [("a", "stuff"),
                       ("b", "asdf fix"),
                       ("c", "Refuse an empty register submit so a blank class is not stored"),
                       ("d", "final final FINAL")],
                      "c", "The useful message says what changed and why. The others force a teammate to open the diff.",
                      "Say what and why."),
                     outcomes=VC),
                card("ex-09", "Why a branch", "A branch is a line of work, not a copy of the college.", WR, 6, ["Branching"],
                     ("short", "branch", "You will change the confirmation text while a teammate fixes empty submit on main. Why create a branch, and what command starts one called fix-confirmation?",
                      "Why: ... Command: ...",
                      "The branch keeps the confirmation experiment off main until it is reviewed. Command: git switch -c fix-confirmation", 60),
                     outcomes=VC),
                card("ex-10", "A merge", "Say what a merge does here.", SC, 5, ["Merging"],
                     ("single", "merge", "fix-confirmation is reviewed and should become part of main. What is the merge for?",
                      [("a", "To delete main and keep only the laptop copy"),
                       ("b", "To bring the confirmation change into main while keeping the history of both lines"),
                       ("c", "To email the class list to every learner"),
                       ("d", "To skip the review because a merge means the code is correct")],
                      "b", "A merge joins the reviewed branch into main. It does not prove the code is right by itself.",
                      "Merge after the review, not instead of it."),
                     outcomes=VC),
                card("ex-11", "A printed conflict", "Both sides edited the same line. Choose what to keep and why.", WR, 10, ["Merge conflicts"],
                     ("c", "conflict", "Supplied conflict", CONFLICT),
                     ("short", "keep", "The requirement is that the tutor can tell the register saved. Which line do you keep, what do you delete, and why?",
                      "Keep: ... Delete: ... Why: ...",
                      "Keep 'Request received' if that is the sentence the trial required. Remove the conflict markers. 'Saved' alone failed the earlier trial if tutors could not tell.", 80),
                     outcomes=VC),
                card("ex-12", "A pull request note", "Write the review comment. This is text, not a live Git host.", WR, 8, ["Code review"],
                     ("short", "review", "Write a short pull request comment on the confirmation change. Say one thing that meets the requirement and one check you still want re-run.",
                      "Meets the requirement: ... Re-run: ...",
                      "The clearer sentence meets the tutor test. Re-run the empty-submit test so the new sentence does not appear for a blank register.", 70),
                     outcomes=VC),
            ],
        },
        {
            "title": "Lesson 2: Maintenance, support, training, updates",
            "summary": "Map support, fixes, training and updates onto Oakfield, including the message if a release fails.",
            "exercises": [
                card("retrieval", "Who needs a notice", "A Monday screen change affects the evening class.", WR, 6, ["Maintenance"],
                     ("short", "who", "If the register screens change on Monday, who needs training or a notice before they use it?",
                      "Who: ...",
                      "Tutors taking classes, and anyone on the service desk who will take calls.", 40),
                     outcomes=MAINT),
                card("main", "The maintenance map", "Separate system support, user support, bug fixing, training and updates.", WR, 14, ["Maintenance"],
                     ("h2", "Five different jobs"),
                     ("short", "map", "For Oakfield, write one line each for system support, user support, bug fixing, training and updates.",
                      "System: ... Users: ... Bugs: ... Training: ... Updates: ...",
                      "System: the service stays up. Users: a tutor who is stuck. Bugs: the wrong learner marked absent. Training: how to read the new confirmation. Updates: a planned later change.", 120),
                     ("short", "comm", "If a release fails at 18:00, what is the one message to tutors? Do not repeat a Week 9 rollback procedure in full.",
                      "Message: ...",
                      "Use the paper register for this class. We have returned to the previous version.", 40),
                     outcomes=MAINT),
                card("formative", "Where tutors go at 18:00", "Support has to be a real route.", WR, 6, ["Support"],
                     ("short", "plan", "If the register fails at 18:00, where does the tutor go first, according to your outline?",
                      "They ...",
                      "Name a person or a desk, and the fallback. 'Someone will notice' is not a route.", 40),
                     outcomes=MAINT),
                card("ex-04", "What kind of work", "Sort four real events.", CL, 6, ["Maintenance"],
                     ("classify", "kind", "Classify each Oakfield event.",
                      [("support", "User support"), ("bug", "Bug fix"), ("train", "Training"), ("update", "Update")],
                      [("item-1", "A tutor cannot remember where the confirmation sentence appears", "support"),
                       ("item-2", "The register stores the wrong learner as absent", "bug"),
                       ("item-3", "Show tutors the new confirmation before Monday's class", "train"),
                       ("item-4", "Ship the contrast fix for the grey button as a planned change", "update")],
                      "Support helps a person now. A bug is a fault in the product. Training prepares people. An update is a planned release.",
                      "Do not call every event a bug."),
                     outcomes=MAINT),
                card("ex-05", "A support reply", "Write to a tutor, not to another developer.", WR, 8, ["User support"],
                     ("short", "reply", "A tutor messages: 'It says request received but I do not trust it.' Write a short reply in plain language.",
                      "Reply: ...",
                      "Tell them that sentence means the register saved, and who to call if the class list looks wrong. Do not paste source code.", 60),
                     outcomes=MAINT),
                card("ex-06", "One training point", "The screen changed. What must staff practise?", WR, 6, ["Training"],
                     ("short", "train", "The confirmation sentence changed. What will you ask tutors to practise, and when, before they use it with a class?",
                      "Practise: ... When: ...",
                      "Find the sentence 'Request received' on a sample class, before Monday evening.", 50),
                     outcomes=MAINT),
                card("ex-07", "Which test after the fix", "Link the bug fix back to Week 9.", SC, 5, ["Regression"],
                     ("single", "again", "You fix the bug that marked the wrong learner absent. Which test do you repeat?",
                      [("a", "The attendance test that failed, and a nearby test that a correct learner is still stored"),
                       ("b", "No test, because a fix is finished when the code compiles"),
                       ("c", "Only a spelling test of the college name"),
                       ("d", "A survey about the logo")],
                      "a", "Repeat the failed attendance test and a check that a correct learner is still stored.",
                      "A compile is not the test the bug failed."),
                     outcomes=MAINT),
                card("ex-08", "Working on the same file", "Two people, one register.py.", WR, 6, ["Collaboration"],
                     ("short", "share", "Two developers need register.py today. What should they do before either commits, so they do not overwrite each other?",
                      "They should ...",
                      "Agree who owns the change, use a branch, and look at the remote history before they push.", 50),
                     outcomes=MAINT),
                card("ex-09", "Review the diff", "A one-line change. Comment as a reviewer.", WR, 6, ["Code review"],
                     ("p", "intro", "Diff: the empty-submit check was removed so the form 'feels faster'."),
                     ("short", "comment", "Write the review comment. Say whether you would accept the change.",
                      "Comment: ... Accept: ...",
                      "Do not accept it. Empty submit must still be refused. Speed is not a reason to store a blank class.", 50),
                     outcomes=MAINT),
            ],
        },
        {
            "title": "Lesson 3: Why the SDLC adds organisational value",
            "summary": "Explain the value to Oakfield using work the group has already done. Do not choose a methodology.",
            "exercises": [
                card("retrieval", "Stages already practised", "List stages you have used with Oakfield.", WR, 6, ["SDLC"],
                     ("short", "stages", "List the lifecycle stages you have already practised with Oakfield, in the order you met them.",
                      "1. ...",
                      "Research, requirements, design, prototype, test, release and maintenance are enough. Use your own words if they are accurate.", 60),
                     outcomes=VAL),
                card("main", "A manager can read this", "Use one artefact from earlier weeks as evidence.", WR, 12, ["SDLC"],
                     ("h2", "Value, with evidence"),
                     ("p", "intro", "Skipping a stage on a service people must use can harm the learners with the least choice."),
                     ("short", "value", "Explain why following the lifecycle adds value for Oakfield. Name one artefact you have already produced.",
                      "The lifecycle helps because ... Artefact: ...",
                      "Name something real, such as the Week 7 data design, the prototype question, or the test row for a blank id.", 90),
                     ("short", "skip", "What fails if Oakfield skips user analysis or testing? Name the harm and the missing artefact.",
                      "If user analysis is skipped: ... If testing is skipped: ...",
                      "User analysis: the service fits the sponsor and not the tutor. Testing: a full course or a blank register is stored.", 80),
                     outcomes=VAL),
                card("formative", "One benefit", "One sentence a manager would accept.", WR, 6, ["SDLC"],
                     ("short", "b", "State one organisational benefit of following the lifecycle, in a sentence a manager would accept.",
                      "Benefit: ...",
                      "Tie it to a class that can trust the register, not to a tool brand.", 40),
                     outcomes=VAL),
                card("ex-04", "Which stage would have caught it", "A failure has a stage that should have seen it.", SC, 5, ["SDLC"],
                     ("single", "catch", "The live register stores a blank class. Which earlier stage, done properly, would most directly have caught that?",
                      [("a", "Testing the empty submit, with the expected result that it is refused"),
                       ("b", "Choosing a project logo"),
                       ("c", "Printing the staff handbook cover"),
                       ("d", "Renaming the repository")],
                      "a", "The empty-submit test is the check for a blank class. A logo does not catch it.",
                      "Point at the stage that produces the relevant evidence."),
                     outcomes=VAL),
                card("ex-05", "Outputs, not slogans", "Match a stage to the thing it leaves behind.", CL, 6, ["SDLC"],
                     ("classify", "out", "Classify each output.",
                      [("req", "Requirements"), ("test", "Testing"), ("rel", "Release"), ("maint", "Maintenance")],
                      [("item-1", "The acceptance criterion for a saved register", "req"),
                       ("item-2", "The test row whose expected result is a refused empty submit", "test"),
                       ("item-3", "The note of what changed for Monday's tutors", "rel"),
                       ("item-4", "The route a tutor uses when the register fails at 18:00", "maint")],
                      "Each stage leaves evidence. The criterion is requirements. The row is testing. The Monday note is release. The 18:00 route is maintenance.",
                      "Do not file every output under maintenance."),
                     outcomes=VAL),
                card("ex-06", "History inside the next increment", "Version control serves the next small change. This is not a methodology choice.", WR, 6, ["Version control"],
                     ("short", "next", "The next increment only changes the confirmation sentence. What should the history show after that increment, and what is out of scope?",
                      "History should show: ... Out of scope: ...",
                      "A commit for the confirmation sentence and the retest. A new methodology, payments, or a new product are out of scope.", 60),
                     outcomes=VAL),
                card("ex-07", "Skipped testing", "Use the Oakfield artefact.", WR, 6, ["Testing"],
                     ("short", "harm", "Oakfield skips the empty-submit test and goes live. What is the likely harm on Thursday evening?",
                      "Harm: ...",
                      "A blank register can be stored and the class has no trustworthy record.", 40),
                     outcomes=VAL),
                card("ex-08", "Value without a method brand", "The benefit does not depend on naming a methodology.", SC, 5, ["SDLC"],
                     ("single", "value", "Which statement best explains the value of the lifecycle to Oakfield?",
                      [("a", "The lifecycle is valuable only if the team picks a branded method this week"),
                       ("b", "The lifecycle leaves checks and records so a class is not the first place a fault is found"),
                       ("c", "The lifecycle means documentation can be skipped if the code runs"),
                       ("d", "The lifecycle replaces the need to talk to tutors")],
                      "b", "The value is the checks and records. Choosing a branded method is later work, in Weeks 13 and 14.",
                      "Do not skip tutors or the records."),
                     outcomes=VAL),
            ],
        },
    ],
    "homework": {
        "title": "Homework: the last update you noticed",
        "summary": "Describe one real update, the user-facing change, and who needed to know.",
        "id_suffix": "last-update",
        "minutes": 20,
        "topics": ["Updates", "Training"],
        "blocks": [
            ("h2", "Independent study"),
            ("short", "update", "Name a service you use, what the last update changed for you, and who else needed to know.",
             "Service: ... Change: ... Who: ...",
             "One real update. Say what a person had to do differently.", 70),
            ("short", "oak", "What notice would Oakfield tutors need if the register changed in that way?",
             "Notice: ...",
             "Name the audience and the action. A minimum of a few clear sentences.", 40),
        ],
    },
}
