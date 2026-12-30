# Running JEEVERSE as an admin

Open the site, sign in, click your picture at the top right and choose **Admin**. No code is needed for anything on this page. A change is there for students with the next page they open.

## Who may do what

| Role | Gets it | May do |
| --- | --- | --- |
| Student | Everybody, at sign-up | Learn, play, take tests. Never sees admin pages |
| Teacher | You, under People | Also make classrooms and see the progress of students who joined them. No admin pages |
| Admin | The super admin, under Team | The parts you tick |
| Super admin | Only the owner of the address in the Render setting `SUPER_ADMIN_EMAIL` | Everything, and the only one who can make admins |

The super admin cannot be suspended, changed or deleted by anybody, so you cannot lock yourself out. An admin can never make another admin, touch another admin's account, or see the log.

## Give your partner access

1. Admin, **Team**, Add an admin.
2. Enter the email address they use, and tick what they may do. Leave "Temporary passwords" off: whoever can set one could sign in as that student.
3. Press Add admin. They get an email.
4. They open the site and sign in **with Google**, using that address. The role is there at once. Without Google they create an account and use "Forgot password?" once, because the link proves that the address is theirs.

An invitation is valid for 30 days. Under Team you can change what an admin may do, or take the role away. That works at once, also when they are signed in.

## The parts

- **Overview.** Real numbers from the database. "Active" means: answered, played or studied something in that time.
- **People.** Search, open an account, suspend and restore it, make somebody a teacher.
- **Games.** Change the name, the line below it and the steps of "How to play", switch single levels off, sort games into categories, hide a game. "Use the built-in texts" brings the original back.
- **Questions.** *Added here* are your own. *Built in* come with the site: written ones can be corrected, all can be hidden. Deleted questions are kept and can be brought back. At the top are the mistakes that students reported.
- **Syllabus.** Rename subjects, rename, add and hide chapters and topics, write explanations, goals, check questions and lessons.
- **Activity** and the log of every change (the log is for the super admin only).

## Add a topic or a chapter

1. Admin, **Syllabus**, choose the subject. Press **New chapter**, or choose a chapter and press **New topic**.
2. Fill in everything: goals, the explanation, one check question with four options, and why the right one is right.
3. Then add questions for it: **Questions**, choose the chapter, New question. Until there are some, students see "Questions for this chapter are on their way".

A new topic has text, a check question, practice and tests at once. A game for it needs a developer, see [HANDBOOK.md](HANDBOOK.md).

## Rules worth keeping

- Mark a question as previous-year only when it is copied exactly from an official paper, with the paper and the year.
- Hide instead of rebuilding. Hiding never deletes a result of a student.
- Have a teacher read new explanations and questions before many students use them.

## What still needs a developer

How a game works, new games, new levels, new kinds of questions, the four subjects themselves, colours and layout, and the patterns of JEE and NEET.
