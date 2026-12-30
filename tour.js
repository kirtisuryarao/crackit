// Guided tour shared by the student and officer portals.
// It relies on each portal's own globals: navigate(), page and state/db.
(() => {
  const isStudent = document.body.classList.contains('student-app');

  // page: screen to open. target: element to highlight (omit for a centred card).
  const studentSteps = [
    {title: 'Welcome to DriveReady', text: 'This short tour shows you where to find jobs, track applications and practise for interviews. You can skip it now and replay it later.'},
    {page: 'overview', target: '#main .stats', title: 'Your placement snapshot', text: 'See how many opportunities you are eligible for and how your applications are going.'},
    {page: 'jobs', target: '.job-board-toolbar', title: 'Find the right job', text: 'Search campus drives and filter them by type or location. Use the “Eligible for me” tab to see the ones you can apply to.'},
    {page: 'applications', target: '#main .application-card, #main .empty', title: 'Track every application', text: 'Each application shows its current round, from Applied through to Offer.'},
    {page: 'profile', target: '.profile-id-card', title: 'Keep your profile current', text: 'Your CGPA, department and backlogs decide which drives you can apply to. Your placement officer verifies any academic changes.'},
    {page: 'documents', target: '#main .page-heading', title: 'Upload your resume', text: 'Keep your resume and certificates here as PDFs, up to 5 MB each.'},
    {page: 'prep', target: '.prep-track', title: 'Practise for interviews', text: 'Try timed quizzes, HR questions and a written mock interview. You can save a session and come back to it.'},
    {page: 'codelab', target: '.q-tabs', title: 'Build real projects', text: 'Code Lab has projects with files, an editor and checks. You can also open an empty playground to try an idea.'},
    {page: 'codequest', target: '.q-tabs', title: 'Build skills with quests', text: 'Code Quest has coding problems, lessons and a study plan. The menu also has Aptitude, Communication, Management and Engineering quests.'},
    {page: 'events', target: '#main .student-event-card, #main .empty', title: 'Never miss an event', text: 'Register for company talks and assessments, then add them to your calendar.'},
    {page: 'overview', target: '.tour-button', title: 'You’re ready to go', text: 'Select Tour here whenever you want to see this again.'}
  ];
  const officerSteps = [
    {title: 'Welcome to the placement office', text: 'This short tour follows a placement season, from creating a drive to reporting results. You can skip it now and replay it later.'},
    {page: 'dashboard', target: '#main .stats', title: 'Your season at a glance', text: 'See registered students, placements and other key numbers for the current batch.'},
    {page: 'drives', target: '#main .page-heading', title: 'Create placement drives', text: 'Add a company’s role, package and eligibility rules. Drafts stay hidden from students until you publish them.'},
    {page: 'students', target: '#main .stats', title: 'Verify your students', text: 'Check who is waiting for verification. Students need review again when they change academic details.'},
    {page: 'applications', target: '#main .toolbar', title: 'Move candidates forward', text: 'Choose a drive, then move each applicant through its rounds. Students see the new stage in their portal.'},
    {page: 'offers', target: '#main .page-heading', title: 'Record offers', text: 'Add offers as companies make them. Placement totals update from the offer status.'},
    {page: 'events', target: '#main .page-heading', title: 'Schedule events', text: 'Add talks, assessments and interviews. Students can register from their portal.'},
    {page: 'announcements', target: '#main .page-heading', title: 'Keep students informed', text: 'Publish an update and choose who it is for.'},
    {page: 'reports', target: '#main .page-heading', title: 'Report your results', text: 'Review placement results and export them as a CSV file.'},
    {page: 'settings', target: '#settings-form select', title: 'Set your placement policy', text: 'Choose what counts as placed, and whether students can withdraw or keep applying after an offer.'},
    {page: 'dashboard', target: '.tour-button', title: 'You’re ready to go', text: 'Select Tour here whenever you want to see this again.'}
  ];
  let steps = isStudent ? studentSteps : officerSteps;

  const tour = document.createElement('dialog');
  tour.className = 'tour';
  tour.setAttribute('aria-labelledby', 'tour-title');
  tour.setAttribute('aria-describedby', 'tour-text');
  tour.innerHTML = `<div class="tour-spot"></div>
    <section class="tour-card">
      <div aria-live="polite"><p class="tour-count"></p><h2 id="tour-title"></h2><p id="tour-text" class="tour-text"></p></div>
      <div class="tour-progress" aria-hidden="true"><i></i></div>
      <div class="tour-actions"><button type="button" class="tour-skip" data-tour="close">Skip tour</button><button type="button" data-tour="back">Back</button><button type="button" class="primary" data-tour="next">Next</button></div>
    </section>`;
  document.body.append(tour);
  const find = selector => tour.querySelector(selector);
  const spot = find('.tour-spot'), card = find('.tour-card');
  const skipButton = find('[data-tour=close]'), backButton = find('[data-tour=back]'), nextButton = find('[data-tour=next]');

  let index = 0, startPage = '', scrolledTo = null, frame = 0;

  const isReady = () => isStudent ? Boolean(state) : Boolean(db);
  const currentPage = () => isStudent && page === 'job' ? `job/${jobId}` : page;
  // Remembered per student, so a shared computer still greets each new student.
  const seenKey = () => `driveready-tour-v1-${isStudent ? `student-${state.student.id}` : 'officer'}`;
  // Storage can be blocked by the browser. The tour still works without it.
  function hasSeen() { try { return Boolean(localStorage.getItem(seenKey())); } catch { return true; } }
  function markSeen() { try { localStorage.setItem(seenKey(), '1'); } catch {} }

  function findTarget() {
    const selector = steps[index].target;
    if (!selector) return null;
    return [...document.querySelectorAll(selector)].find(el => el.getClientRects().length) || null;
  }

  function place() {
    const width = innerWidth, height = innerHeight, gap = 16, edge = 12;
    const cardWidth = card.offsetWidth, cardHeight = card.offsetHeight;
    const target = findTarget();
    const clamp = (value, size, limit) => Math.max(edge, Math.min(value, limit - size - edge));
    let left = (width - cardWidth) / 2, top = (height - cardHeight) / 2;
    spot.classList.toggle('centered', !target);
    if (!target) {
      Object.assign(spot.style, {left: `${width / 2}px`, top: `${height / 2}px`, width: '0px', height: '0px'});
    } else {
      if (scrolledTo !== index) {
        scrolledTo = index;
        // Leave room under the highlight for the card.
        const box = target.getBoundingClientRect();
        const room = height - cardHeight - gap * 2;
        scrollBy({top: box.top - Math.max(edge * 2, (room - box.height) / 2), behavior: 'instant'});
      }
      const box = target.getBoundingClientRect(), pad = 6;
      const x1 = Math.max(4, box.left - pad), y1 = Math.max(4, box.top - pad);
      const x2 = Math.min(width - 4, box.right + pad), y2 = Math.min(height - 4, box.bottom + pad);
      Object.assign(spot.style, {left: `${x1}px`, top: `${y1}px`, width: `${Math.max(0, x2 - x1)}px`, height: `${Math.max(0, y2 - y1)}px`});
      left = clamp(x1, cardWidth, width);
      if (y2 + gap + cardHeight + edge <= height) top = y2 + gap;
      else if (y1 - gap - cardHeight >= edge) top = y1 - gap - cardHeight;
      else {
        top = clamp(y1, cardHeight, height);
        if (x2 + gap + cardWidth + edge <= width) left = x2 + gap;
        else if (x1 - gap - cardWidth >= edge) left = x1 - gap - cardWidth;
        else { left = width - cardWidth - edge * 2; top = height - cardHeight - edge * 2; }
      }
    }
    card.style.left = `${Math.max(edge, left)}px`;
    card.style.top = `${Math.max(edge, top)}px`;
  }

  // The portals redraw the page on refresh, so look the target up on every frame.
  function follow() { if (!tour.open) return; place(); frame = requestAnimationFrame(follow); }

  function show(next) {
    index = next;
    scrolledTo = null;
    const step = steps[index], last = index === steps.length - 1;
    if (step.page && step.page !== page) navigate(step.page);
    find('.tour-count').textContent = `Step ${index + 1} of ${steps.length}`;
    find('#tour-title').textContent = step.title;
    find('#tour-text').textContent = step.text;
    find('.tour-progress i').style.width = `${(index + 1) / steps.length * 100}%`;
    skipButton.hidden = last;
    backButton.hidden = index === 0;
    nextButton.textContent = index === 0 ? 'Start tour' : last ? 'Finish' : 'Next';
    nextButton.focus();
    place();
  }

  function start() {
    if (tour.open || !isReady()) return;
    if (isStudent && (dirty || busy || window.subjectHasUnsaved?.())) {
      toast('Save your changes before starting the tour.');
      return;
    }
    // Leave out screens that are turned off for this college.
    if (isStudent) steps = studentSteps.filter(step => !step.page || pageOn(step.page));
    startPage = currentPage();
    document.querySelector('#sidebar').classList.remove('open');
    document.querySelector('#menu').setAttribute('aria-expanded', 'false');
    markSeen();
    tour.showModal();
    show(0);
    cancelAnimationFrame(frame);
    follow();
  }

  function next() { if (index < steps.length - 1) show(index + 1); else tour.close(); }
  function back() { if (index > 0) show(index - 1); }

  tour.addEventListener('click', event => {
    // Keep tour clicks away from the portal's document-level click handler.
    event.stopPropagation();
    const action = event.target.closest('[data-tour]')?.dataset.tour;
    if (action === 'next') next();
    if (action === 'back') back();
    if (action === 'close') tour.close();
  });
  tour.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); next(); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); back(); }
  });
  // Runs for Finish, Skip and Escape: go back to where the person started.
  tour.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    if (currentPage() !== startPage) navigate(startPage);
    document.querySelector('.tour-button').focus();
  });
  document.querySelector('.tour-button').addEventListener('click', start);

  // Offer the tour once, on the home screen only, when the data has loaded.
  const waiting = setInterval(() => {
    if (!isReady()) return;
    clearInterval(waiting);
    if (page === steps[1].page && !document.querySelector('#dialog').open && !hasSeen() && (isStudent || !config.user.viewing)) start();
  }, 150);
})();
