# Async Drawing AI Queue UI Patch (2026-08-27)

- Upload button now means upload + queue, not synchronous evaluation.
- Student sees `Navbatda` / `AI tekshirmoqda`.
- Task detail polls evaluation results every 10 seconds only while a job is active.
- Once evaluation finishes, task metadata is refreshed so etalon visibility remains correct.
- A new attempt is hidden while the previous attempt is active.
- Result diagnostics show the uploaded drawing while evaluation is queued/running.
- Teacher submissions page also distinguishes queued/evaluating states.

Run:
```powershell
npm run build
```
