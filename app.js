'use strict';
/* Poom, the Social Animal
   A coaching game for shy teens: practise in the game, then take small real-world steps.
   Everything is saved only on this device (localStorage). No accounts, no tracking. */

// ---------- saved data ----------
const KEY = 'poom-social-animal-v1';
const DEFAULTS = {
  v: 1, name: '', intro: false, courage: 0, sound: true,
  done: {},      // quest id -> how many times completed
  trials: {},    // trial id -> best embers (1-3)
  log: [],       // chronicle entries
  shield: '',    // chosen "shield phrase"
  speech: { topic: '', hook: '', p1: '', p2: '', p3: '', close: '' },
  breaths: 0, rehearsals: 0
};
function fresh() { return JSON.parse(JSON.stringify(DEFAULTS)); }
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      const s = Object.assign(fresh(), o);
      s.speech = Object.assign(fresh().speech, o.speech || {});
      if (!Array.isArray(s.log)) s.log = [];
      if (!s.done || typeof s.done !== 'object') s.done = {};
      if (!s.trials || typeof s.trials !== 'object') s.trials = {};
      return s;
    }
  } catch (e) { /* storage blocked or broken: start fresh */ }
  return fresh();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
let S = load();

// ---------- sound (Web Audio, no files) ----------
let AC = null;
function tone(freq, dur, type, vol, delay) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain();
    const t0 = AC.currentTime + (delay || 0);
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol || 0.07, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(AC.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  } catch (e) { /* no sound available */ }
}
const sfx = {
  tap: () => tone(330, 0.09, 'triangle', 0.04),
  good: () => { tone(392, 0.3); tone(523, 0.4, 'sine', 0.07, 0.12); },
  ok: () => tone(349, 0.25),
  soft: () => tone(233, 0.3, 'sine', 0.05),
  win: () => [196, 262, 330, 392, 523].forEach((f, i) => tone(f, 1.1, 'triangle', 0.06, i * 0.15)),
  bell: () => tone(660, 1.2, 'sine', 0.05)
};

// ---------- game content ----------
const RANKS = [
  [0, 'Wanderer'], [50, 'Squire'], [150, 'Pathfinder'], [300, 'Knight of Words'],
  [500, 'Herald'], [800, 'Champion'], [1200, 'The Social Animal']
];
const TIERS = { 1: ['Ember', 'A small step', 20], 2: ['Flame', 'A medium step', 35], 3: ['Blaze', 'A big step', 50] };

const PATHS = [
  { id: 'g', icon: '👋', name: 'Path of Greeting', sub: 'Say hi in a friendly way',
    lore: 'Every friendship in history began with one small hello. A greeting takes two seconds: look up, small smile, one word.' },
  { id: 's', icon: '💬', name: 'Path of Small Talk', sub: 'Keep a light chat going',
    lore: 'Small talk is not about being clever. It is a game of catch: answer, add a little, then throw a question back.' },
  { id: 'p', icon: '📜', name: 'Path of the Speaker', sub: 'Prepare and give a talk',
    lore: 'Good speakers are not fearless. They are prepared. A hook, three points and a clear ending will carry you.' }
];

// Practice scenes. Each option: [what you do, score 0-2, coaching note]
const TRIALS = [
  { id: 'gt1', p: 'g', t: 'The Hallway', d: 'A classmate looks up as you walk in.', r: [
    { s: 'You walk into class. Kai, who sits near you, looks up.', o: [
      ['Say "Hey Kai" with a small smile and a quick look at his eyes.', 2, 'Short, warm, done. A greeting only needs about two seconds of eye contact and a small smile.'],
      ['Nod quietly and sit down.', 1, 'A nod counts. It is a real greeting. Next time, try adding one word: "Hey."'],
      ['Look at your phone and hope he does not notice you.', 0, 'That keeps you safe for now, and lots of people do it. But Kai may think you do not want to talk. A nod is a tiny step up.']] },
    { s: 'Kai says: "Hey! Did you finish the maths homework?"', o: [
      ['"Most of it. Number 5 was brutal. Did you get it?"', 2, 'You answered, added a detail, and passed the ball back with a question. That is the whole secret of conversation.'],
      ['"Yeah."', 1, 'Honest and fine. Adding one small detail gives Kai something to reply to.'],
      ['Shrug and look away.', 0, 'Your body spoke for you and said "go away", even if you did not mean it. One word is enough to keep the door open.']] },
    { s: 'The teacher walks in. The chat is ending.', o: [
      ['"Talk later."', 2, 'A clean ending makes the next hello easier.'],
      ['Just turn to the front.', 1, 'Works fine. A quick "later" leaves a friendlier last impression.'],
      ['"Sorry for bothering you."', 0, 'You did not bother anyone. Kai talked to you because he wanted to. No apology needed.']] }
  ] },
  { id: 'gt2', p: 'g', t: 'The Shop Counter', d: 'A friendly shopkeeper is at the till.', r: [
    { s: 'You reach the counter at a small shop. The shopkeeper looks up.', o: [
      ['Say "Hello" as you put your things down.', 2, 'Shops are the perfect training ground: short, friendly, and you never need a clever line.'],
      ['Put your things down without a word.', 1, 'Nothing wrong with it. But this is a free, low-risk chance to practise one word.'],
      ['Step back and let someone else go first to avoid it.', 0, 'Waiting makes the nervous feeling grow. Going first gets it over with while it is still small.']] },
    { s: 'She smiles: "Hot day, isn\'t it?"', o: [
      ['"So hot. I\'m melting out there."', 2, 'Agree and add a little. That is all small talk asks of you.'],
      ['"Yes."', 1, 'A fine answer. One extra word or a smile makes it feel warmer.'],
      ['Say nothing and get your money out.', 0, 'She was being friendly, not testing you. Any answer at all would have been enough.']] },
    { s: 'She hands you your bag.', o: [
      ['"Thank you. Have a good day."', 2, 'You just made someone\'s day slightly better. That is real social skill.'],
      ['"Thanks."', 2, 'Simple and polite. Full marks. Not every moment needs more.'],
      ['Take the bag and leave quickly.', 0, 'Rushing out is the nerves talking. "Thanks" is one word and you have already done the hard part.']] }
  ] },
  { id: 'gt3', p: 'g', t: 'The New Face', d: 'A new student sits alone near you.', r: [
    { s: 'At lunch, a new student is sitting alone at the next table.', o: [
      ['Say "Hey. You just joined, right?"', 2, 'Simple and friendly. Remember, he is probably more nervous than you are.'],
      ['Give a small smile and a wave.', 1, 'A kind signal. It tells him you are friendly. A "hey" would open the door wider.'],
      ['Decide someone else will probably talk to him.', 0, 'Everyone thinks that, so often nobody does. You know what sitting alone feels like, which makes you the right person.']] },
    { s: 'He says: "Yeah, I\'m Ben. First week."', o: [
      ['"How is it going so far?"', 2, 'An open question lets him say as much or as little as he wants.'],
      ['"Cool."', 1, 'Friendly, but it hands him nothing to answer. Questions keep things moving.'],
      ['"Oh." Then go silent.', 0, 'Going blank happens to everyone. Keep one spare question in your pocket: "How is it going so far?"']] },
    { s: 'Ben: "It\'s okay. I don\'t really know where anything is yet."', o: [
      ['"The lunch line is shortest on the left side. Want me to show you around?"', 2, 'Helping is the easiest way to connect. You do not need to be funny, just useful.'],
      ['"You\'ll figure it out."', 1, 'True and kind enough. Offering one helpful tip would mean a lot to someone new.'],
      ['Check your phone because you ran out of things to say.', 0, 'Running out of words is normal. A helpful fact or a simple question is always available.']] }
  ] },

  { id: 'st1', p: 's', t: 'The Waiting Game', d: 'You and a classmate wait in silence.', r: [
    { s: 'You and Mark are both waiting for club to start. Nobody is talking.', o: [
      ['"Did you play or watch anything good this weekend?"', 2, 'An open question about free time works on almost anyone.'],
      ['"Long wait today."', 1, 'A fine opener. A statement can land flat though, so add a question to it.'],
      ['Stay silent and look at the floor.', 0, 'Silence is not a crime. But Mark may be hoping someone else goes first, just like you.']] },
    { s: 'Mark: "I played a new football game most of Saturday."', o: [
      ['"Nice. What\'s it like? Worth getting?"', 2, 'A follow-up question shows you listened. People like being listened to more than being impressed.'],
      ['"I don\'t really play football games."', 1, 'Honest, but it closes the topic. You can be curious about things you do not do.'],
      ['"Okay."', 0, 'That ends the chat. You do not need to know football. "What\'s it like?" works for anything.']] },
    { s: 'Mark: "It\'s great. What about you, what do you play?"', o: [
      ['"Mostly building games. I once spent a week on one castle. Ever tried one?"', 2, 'Answer, add a detail, return the question. You just played a perfect round of catch.'],
      ['"Just some games."', 1, 'A real answer, but a bit hidden. One detail gives him something to grab.'],
      ['"Nothing interesting."', 0, 'You hid yourself. He asked because he wants to know. Your interests are interesting to people who ask.']] }
  ] },
  { id: 'st2', p: 's', t: 'The Awkward Pause', d: 'A chat with a cousin goes quiet.', r: [
    { s: 'At a family dinner you are chatting with a cousin. The topic runs out and there is a pause.', o: [
      ['"What\'s the best thing you ate this week?"', 2, 'A pause is just a place to start a new topic. It is not a failure.'],
      ['Wait and see if they say something.', 1, 'Pauses are normal, and waiting is okay. Having one spare question ready makes them less scary.'],
      ['Say "well... bye" and move away.', 0, 'The pause felt bigger to you than to them. Most pauses last only a few seconds.']] },
    { s: 'Cousin: "I tried to cook fried rice and burnt it."', o: [
      ['"Ha! How bad? Smoke alarm bad?"', 2, 'Playful curiosity. You invited them to tell the story.'],
      ['"I can\'t cook either."', 1, 'Relating is good. Add a question so the story keeps going.'],
      ['"That\'s dumb."', 0, 'Teasing only works with close friends who know you are joking. Curiosity is safer and kinder.']] },
    { s: 'You start to answer and stumble over your words.', o: [
      ['Smile, say "let me try that again", and repeat it.', 2, 'Fixing a stumble calmly looks confident. Everyone trips on words.'],
      ['Keep going as if nothing happened.', 2, 'Also great. Most people did not even notice.'],
      ['Go quiet for the rest of dinner.', 0, 'One stumble feels huge inside and tiny outside. They will forget it in seconds. You can rejoin anytime.']] }
  ] },
  { id: 'st3', p: 's', t: 'The Group Circle', d: 'Three classmates are chatting nearby.', r: [
    { s: 'Three classmates are talking about a movie you have seen.', o: [
      ['Step closer, listen and nod along.', 2, 'Joining a group starts with listening. Standing in the circle is step one.'],
      ['Listen from a distance.', 1, 'A safe start. One or two steps closer turns you from audience into part of the group.'],
      ['Walk away. They did not invite you.', 0, 'Groups rarely send invitations. Standing nearby and listening is how most people join.']] },
    { s: 'There is a short gap in the talk.', o: [
      ['"The ending surprised me. Did you guess it?"', 2, 'One short opinion plus a question. You do not need a speech to join in.'],
      ['"Yeah, I saw it too."', 1, 'You are in. Adding what you thought gives them more to work with.'],
      ['Wait for the perfect moment to speak.', 0, 'The perfect moment never arrives. A good-enough moment is all you need.']] },
    { s: 'Someone says: "Really? I thought the ending was obvious."', o: [
      ['"Ha, maybe I\'m easy to fool. What gave it away?"', 2, 'Light and curious. Disagreeing about a movie is just conversation.'],
      ['"Oh. Maybe."', 1, 'Fine. You are allowed to keep your own opinion too.'],
      ['Feel embarrassed and leave.', 0, 'They disagreed with your opinion, not with you. That is what friends do all day long.']] }
  ] },

  { id: 'pt1', p: 'p', t: 'The Opening Line', d: 'Plan a two-minute talk.', r: [
    { s: 'You must give a two-minute talk about a hobby. How do you start?', o: [
      ['With a question: "Have you ever lost three hours without noticing?"', 2, 'A hook pulls the room in. A question, a surprising fact or a tiny story all work.'],
      ['"My talk is about my hobby."', 1, 'Clear, and it works. A hook would wake the room up first.'],
      ['"Sorry, I\'m really bad at this."', 0, 'This tells the room to expect a bad talk before you begin. Skip the apology. They are on your side.']] },
    { s: 'What goes in the middle?', o: [
      ['Three clear points, one idea each.', 2, 'Three is the magic number. Easy for you to remember and easy for them to follow.'],
      ['Everything you know about the topic.', 1, 'You clearly know your stuff. But too much makes people lose the thread. Pick your best three.'],
      ['No plan. See what comes out.', 0, 'Winging it makes nerves worse. A simple plan is a handrail when your mind goes blank.']] },
    { s: 'How do you end?', o: [
      ['One summing-up line, then "Thank you."', 2, 'A clear ending tells people it is time to clap. Practise your last line most.'],
      ['"So... yeah. That\'s it."', 1, 'Very common. A planned last line makes you look far more confident.'],
      ['Trail off and hurry back to your seat.', 0, 'The ending is what people remember. Stand still for one more second and say thank you.']] }
  ] },
  { id: 'pt2', p: 'p', t: 'The Pounding Heart', d: 'You are next to speak.', r: [
    { s: 'You are next. Your heart is pounding and your hands feel shaky.', o: [
      ['Breathe out slowly, longer than you breathe in, three times.', 2, 'A long out-breath tells your body the danger is over. It works in under a minute.'],
      ['Tell yourself "calm down, calm down!"', 1, 'Arguing with nerves often makes them louder. Breathing works on the body directly.'],
      ['Ask if you can skip it.', 0, 'Skipping feels great for a minute and makes next time harder. Asking for a shorter version is a better deal.']] },
    { s: 'A thought arrives: "Everyone will see that I am nervous."', o: [
      ['"Nerves mostly do not show. And most people are thinking about their own turn."', 2, 'True. Studies show speakers look far calmer than they feel.'],
      ['"I must not look nervous."', 1, 'That adds pressure. You are allowed to be nervous and still do well.'],
      ['"This is going to be a disaster."', 0, 'That is your alarm system guessing, not a fact. Ask: what is the most likely thing to happen?']] },
    { s: 'You stand up. Where do you look?', o: [
      ['Pick three friendly faces and give each one a sentence.', 2, 'It feels like chatting with three people instead of facing a crowd.'],
      ['Just above heads, at the back wall.', 1, 'A classic trick, and it works. Real faces will feel even better once you are ready.'],
      ['Down at your notes the whole time.', 0, 'Notes are fine to glance at. Looking up now and then makes your voice carry and helps people follow.']] }
  ] },
  { id: 'pt3', p: 'p', t: 'The Blank Mind', d: 'Things go wrong mid-talk.', r: [
    { s: 'Halfway through your talk, you forget your next point.', o: [
      ['Pause, breathe, and glance at your cue card.', 2, 'A pause feels endless to you and looks thoughtful to them.'],
      ['Fill the gap with "um... um... um..."', 1, 'Everyone does it. Silence is actually your friend. Try a quiet pause instead.'],
      ['Say "sorry, I messed it up" and stop.', 0, 'Nobody knows your script, so nobody knows you forgot. Check your card and carry on.']] },
    { s: 'Someone at the back whispers and laughs.', o: [
      ['Assume it is not about you and carry on.', 2, 'It almost never is about you. People whisper about lunch.'],
      ['Speak faster to get it over with.', 1, 'Understandable. Slowing down is what actually makes you look in control.'],
      ['Stop and stare at the floor.', 0, 'Your brain guessed the worst. Look at one friendly face and say your next sentence to them.']] },
    { s: 'At the end, someone asks a question you cannot answer.', o: [
      ['"Good question. I don\'t know, but I\'ll find out."', 2, 'The most confident answer there is. Experts say it all the time.'],
      ['Make a guess and hope it is right.', 1, 'Brave, but risky. "I\'m not sure, I think..." is more honest.'],
      ['Freeze and say nothing.', 0, 'Not knowing is not failing. Keep "I don\'t know, but I\'ll find out" in your pocket.']] }
  ] }
];

// Real-world quests, in three sizes. All are for safe, everyday places.
const QUESTS = [
  { id: 'g1', p: 'g', tier: 1, t: 'The Silent Salute', d: 'Give a small smile and a nod to someone you already know.', tip: 'Look up, smile, nod. No words needed.' },
  { id: 'g2', p: 'g', tier: 1, t: 'Hearth Greeting', d: 'Say "good morning" or "hi" to a family member while looking at their eyes.', tip: 'Two seconds of eye contact is plenty.' },
  { id: 'g3', p: 'g', tier: 2, t: 'Name the Ally', d: 'Say hi to a classmate and use their name: "Hey, ___."', tip: 'People like hearing their own name. Say it early so you do not overthink.' },
  { id: 'g4', p: 'g', tier: 2, t: 'The Merchant', d: 'Greet a shopkeeper or bus driver, and say thank you when you leave.', tip: 'Hello going in, thanks going out. That is the whole quest.' },
  { id: 'g5', p: 'g', tier: 3, t: 'The New Banner', d: 'At school or a club, say hi to someone you do not usually talk to and ask one question.', tip: '"Hey. How\'s your day going?" is enough.' },
  { id: 'g6', p: 'g', tier: 3, t: 'Hail the Hall', d: 'Greet a small group at once: "Hey everyone."', tip: 'Say it as you arrive. You do not have to say anything after.' },

  { id: 's1', p: 's', tier: 1, t: 'The Open Door', d: 'Ask a family member one open question about their day and listen to the answer.', tip: 'Open questions start with What or How. "What was the best part of your day?"' },
  { id: 's2', p: 's', tier: 1, t: 'The True Gift', d: 'Give one honest compliment to someone you know.', tip: 'Make it about something they did or chose: "Nice goal today." "Cool shoes."' },
  { id: 's3', p: 's', tier: 2, t: 'Question and Echo', d: 'Ask a classmate about a game, show or sport, then ask one follow-up question.', tip: 'Follow-ups are easy: "What\'s it like?" "How did you get into that?"' },
  { id: 's4', p: 's', tier: 2, t: 'A Tale of Your Own', d: 'Tell someone one thing about your weekend without being asked.', tip: 'One sentence is enough. Then ask "What about you?"' },
  { id: 's5', p: 's', tier: 3, t: 'The Two-Minute Road', d: 'Keep a chat going for about two minutes with someone you do not know well at school or a club.', tip: 'Answer, add a little, ask back. Repeat.' },
  { id: 's6', p: 's', tier: 3, t: 'Enter the Circle', d: 'Join a group conversation and add one comment or question.', tip: 'Stand close, listen first, then speak in the first good-enough gap.' },

  { id: 'p1', p: 'p', tier: 1, t: 'Voice in the Empty Hall', d: 'Alone in your room, stand up and read one paragraph out loud, slowly.', tip: 'Slower than feels natural is the right speed.' },
  { id: 'p2', p: 'p', tier: 1, t: 'The Mirror Scroll', d: 'Talk out loud for 30 seconds about something you like. Record it if you want, and delete it after.', tip: 'Nobody else will hear it. This is just for your own ears.' },
  { id: 'p3', p: 'p', tier: 2, t: 'Audience of One', d: 'Give a one-minute talk to one family member. Use the Speech Forge to plan it.', tip: 'Hook, three points, ending. Look up at least three times.' },
  { id: 'p4', p: 'p', tier: 2, t: 'The Raised Hand', d: 'Ask or answer one question out loud in class.', tip: 'Decide your question before class. Go early so you do not wait and worry.' },
  { id: 'p5', p: 'p', tier: 3, t: 'The Small Court', d: 'Give a two-minute talk to two or more family members or friends.', tip: 'Rehearse it twice in the Speech Forge first. Pause after your hook.' },
  { id: 'p6', p: 'p', tier: 3, t: 'The Great Hall', d: 'Give a presentation to your class or a group.', tip: 'Three slow breaths before you stand. Find three friendly faces.' }
];

const WORRIES = [
  { w: 'Everyone will stare at me.', a: ['Most people are busy thinking about themselves.', 'A few seconds of attention is something I can handle.', 'Being looked at is not the same as being judged.'] },
  { w: 'I will say something stupid.', a: ['Everyone says clumsy things. People forget them fast.', 'I do not need perfect words. Friendly is enough.', 'If it comes out wrong, I can just say it again.'] },
  { w: 'They do not want to talk to me.', a: ['I cannot read minds. I will find out by saying hi.', 'Most people like being greeted.', 'If someone is not in the mood, that is about their day, not about me.'] },
  { w: 'My mind will go blank.', a: ['A pause looks calm from the outside.', 'I have practised. My mouth knows the first line.', 'Blank moments pass in a few seconds.'] },
  { w: 'I am just not a social person.', a: ['Social skill is a skill. Skills grow with practice.', 'I can be quiet and still be good with people.', 'I am not changing who I am. I am adding tools.'] },
  { w: 'It went badly last time.', a: ['Last time was practice. This time I know more.', 'One bad moment does not predict the next one.', 'I got through it, which proves I can handle it.'] }
];

const CARDS = [
  'What is the best thing you have eaten this week?', 'What game are you playing at the moment?',
  'What is the last thing that made you laugh?', 'If you could skip one school subject forever, which one?',
  'What are you watching these days?', 'What would you do with a free day and no rules?',
  'What is your favourite thing to do after school?', 'Are you more of a morning person or a night person?',
  'What is a food you could eat every day?', 'What is the best place you have ever visited?',
  'What sport or game are you secretly good at?', 'What music do you listen to when you need energy?',
  'What is something you want to learn how to do?', 'What was the best part of your weekend?',
  'If you could have any animal as a pet, what would it be?', 'What is a movie you can watch again and again?',
  'What is the hardest level or boss you have ever beaten?', 'What would your dream holiday look like?',
  'What is something small that made today better?', 'Who is the funniest person you know?'
];

const QUOTES = [
  'Courage is not the absence of fear. It is one small step with the fear still there.',
  'You do not have to be loud to be good with people.',
  'Every expert at talking was once terrible at it.',
  'The nervous feeling is your body getting ready, not a warning to stop.',
  'Small steps, repeated, beat big leaps.',
  'A quiet person who listens well is rare and valued.',
  'You only need to be a little braver than yesterday.'
];

const FEELS = ['Better than I feared', 'About what I expected', 'Hard, but I did it'];

// ---------- helpers ----------
const $ = (id) => document.getElementById(id);
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function rankIndex(c) { let i = 0; RANKS.forEach((r, k) => { if (c >= r[0]) i = k; }); return i; }
function pathOf(id) { return PATHS.find((p) => p.id === id); }
function shuffle(n) { const a = []; for (let i = 0; i < n; i++) a.push(i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function tierCount(p, tier) { return QUESTS.filter((q) => q.p === p && q.tier === tier).reduce((n, q) => n + (S.done[q.id] || 0), 0); }
function tierOpen(p, tier) { return tier === 1 || tierCount(p, tier - 1) >= 2; }
function embers(n) { let h = ''; for (let i = 1; i <= 3; i++) h += '<span' + (i > n ? ' class="dim"' : '') + '>🔥</span>'; return h; }
function hero() { return S.name || 'Wanderer'; }
function nextStep() {
  for (const p of PATHS) {
    const t = TRIALS.find((x) => x.p === p.id && !S.trials[x.id]);
    if (t) return { kind: 'trial', item: t, path: p };
    const q = QUESTS.find((x) => x.p === p.id && tierOpen(p.id, x.tier) && !S.done[x.id]);
    if (q) return { kind: 'quest', item: q, path: p };
  }
  return null;
}
function award(n) {
  const before = rankIndex(S.courage);
  S.courage += n; save();
  const after = rankIndex(S.courage);
  return after > before ? RANKS[after][1] : null;
}
function logEntry(e) { e.d = new Date().toISOString(); S.log.unshift(e); if (S.log.length > 200) S.log.length = 200; save(); }

// ---------- navigation ----------
let V = { n: 'home' };
let timers = [];
function clearTimers() { timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); timers = []; }
function go(v) { clearTimers(); V = v; render(); window.scrollTo(0, 0); }

let bannerThen = null;
function banner(big, sub, then) {
  bannerThen = then || null;
  $('banner').innerHTML = '<div class="inner"><div class="big">' + esc(big) + '</div><div class="sub">' + sub + '</div><div class="tap">Tap to continue</div></div>';
  $('banner').hidden = false;
}
function celebrate(points, extra, then) {
  const up = award(points);
  sfx.win();
  if (up) banner('Rank Gained', 'You are now <b>' + esc(up) + '</b><br>+' + points + ' Courage', then);
  else banner('Courage Gained', '+' + points + ' Courage' + (extra ? '<br>' + extra : ''), then);
}

// ---------- screens ----------
const VIEWS = {
  home() {
    const quote = QUOTES[new Date().getDate() % QUOTES.length];
    const ns = nextStep();
    let h = '<div class="hero"><div class="sigil">🔥</div><h1>Welcome back, ' + esc(hero()) + '</h1><p class="muted">Rest by the fire. Step out when you are ready.</p></div>';
    h += '<div class="panel quote">' + esc(quote) + '</div>';
    if (S.shield) h += '<div class="panel"><span class="tag">Your shield phrase</span><div>🛡️ ' + esc(S.shield) + '</div></div>';
    if (ns) {
      h += '<h3>Suggested next step</h3><button class="row next" data-a="' + ns.kind + '" data-id="' + ns.item.id + '"><span class="ico">' + ns.path.icon + '</span><span class="txt"><b>' + esc(ns.item.t) + '</b><small>' + (ns.kind === 'trial' ? 'Practice in the game' : 'Real-world quest') + ' · ' + esc(ns.path.name) + '</small></span><span class="end">Go ›</span></button>';
    }
    h += '<h3>Choose your path</h3>';
    PATHS.forEach((p) => {
      const tr = TRIALS.filter((t) => t.p === p.id), qs = QUESTS.filter((q) => q.p === p.id);
      const done = tr.filter((t) => S.trials[t.id]).length + qs.filter((q) => S.done[q.id]).length;
      h += '<button class="row" data-a="path" data-id="' + p.id + '"><span class="ico">' + p.icon + '</span><span class="txt"><b>' + p.name + '</b><small>' + p.sub + '</small></span><span class="end">' + done + ' / ' + (tr.length + qs.length) + '</span></button>';
    });
    h += '<p class="muted center">You choose the pace. There are no streaks to lose and nothing here can be failed.</p>';
    return h;
  },

  path() {
    const p = pathOf(V.id);
    let h = '<button class="back" data-a="go" data-n="home">‹ Camp</button>';
    h += '<h1>' + p.icon + ' ' + p.name + '</h1><div class="panel quote">' + esc(p.lore) + '</div>';
    h += '<h3>Training grounds · practise safely in the game</h3>';
    TRIALS.filter((t) => t.p === p.id).forEach((t) => {
      h += '<button class="row" data-a="trial" data-id="' + t.id + '"><span class="ico">⚔️</span><span class="txt"><b>' + esc(t.t) + '</b><small>' + esc(t.d) + '</small></span><span class="end">' + (S.trials[t.id] ? embers(S.trials[t.id]) : 'New') + '</span></button>';
    });
    h += '<h3>Real-world quests · you pick the size</h3>';
    [1, 2, 3].forEach((tier) => {
      const open = tierOpen(p.id, tier);
      h += '<p class="muted"><span class="tag">' + TIERS[tier][0] + '</span> ' + TIERS[tier][1] + ' · +' + TIERS[tier][2] + ' Courage' + (open ? '' : ' · 🔒 opens after 2 ' + TIERS[tier - 1][0] + ' quests (' + tierCount(p.id, tier - 1) + '/2)') + '</p>';
      QUESTS.filter((q) => q.p === p.id && q.tier === tier).forEach((q) => {
        const n = S.done[q.id] || 0;
        h += '<button class="row' + (open ? '' : ' locked') + '" ' + (open ? 'data-a="quest" data-id="' + q.id + '"' : 'disabled') + '><span class="ico">' + (open ? '🗡️' : '🔒') + '</span><span class="txt"><b>' + esc(q.t) + '</b><small>' + esc(q.d) + '</small></span><span class="end">' + (n ? 'Done ×' + n : '') + '</span></button>';
      });
    });
    h += '<p class="muted">Repeating a quest is not cheating. Repeating is exactly how nerves shrink.</p>';
    return h;
  },

  trial() {
    const t = TRIALS.find((x) => x.id === V.id);
    if (V.finished) {
      return '<div class="hero"><h1>' + esc(t.t) + '</h1><div class="embers">' + embers(V.stars) + '</div><p>' +
        (V.stars === 3 ? 'Masterful. You handled every moment.' : V.stars === 2 ? 'Well fought. You kept the conversation alive.' : 'You showed up and tried. That is how every skill begins.') +
        '</p><p class="muted">Ready to try something like this for real? Pick a small quest on this path.</p></div>' +
        '<button class="btn primary" data-a="path" data-id="' + t.p + '">See real-world quests</button>' +
        '<button class="btn" data-a="trial" data-id="' + t.id + '">Practise this scene again</button>' +
        '<button class="btn ghost" data-a="go" data-n="home">Back to camp</button>';
    }
    const r = t.r[V.r];
    let h = '<button class="back" data-a="path" data-id="' + t.p + '">‹ Leave scene</button>';
    h += '<div class="dots">' + t.r.map((_, i) => '<i class="' + (i <= V.r ? 'on' : '') + '"></i>').join('') + '</div>';
    h += '<span class="tag">' + esc(t.t) + '</span><div class="panel scene">' + esc(r.s) + '</div>';
    h += '<p class="muted">What do you do?</p>';
    V.order.forEach((i) => {
      const o = r.o[i];
      const cls = V.pick == null ? '' : (V.pick === i ? ' picked' : ' faded');
      h += '<button class="opt' + cls + '" ' + (V.pick == null ? 'data-a="pick" data-i="' + i + '"' : 'disabled') + '>' + esc(o[0]) + '</button>';
    });
    if (V.pick != null) {
      const o = r.o[V.pick];
      const label = o[1] === 2 ? 'Strong move' : o[1] === 1 ? 'Solid. One step stronger is possible' : 'A safe move, but it costs you';
      h += '<div class="fb s' + o[1] + '"><b>' + label + '</b>' + esc(o[2]) + '</div>';
      if (o[1] < 2) {
        const best = r.o.find((x) => x[1] === 2);
        h += '<p class="muted" style="margin-top:10px">A strong move here: ' + esc(best[0]) + '</p>';
      }
      h += '<button class="btn primary" data-a="nextRound">' + (V.r + 1 < t.r.length ? 'Continue' : 'Finish scene') + '</button>';
    }
    return h;
  },

  quest() {
    const q = QUESTS.find((x) => x.id === V.id), p = pathOf(q.p), tier = TIERS[q.tier];
    let h = '<button class="back" data-a="path" data-id="' + q.p + '">‹ ' + p.name + '</button>';
    h += '<span class="tag">' + tier[0] + ' quest · +' + tier[2] + ' Courage</span><h1>' + esc(q.t) + '</h1>';
    if (V.stage === 'before') {
      h += '<div class="panel">' + esc(q.d) + '<div class="divider"></div><span class="tag">Tip</span><div>' + esc(q.tip) + '</div></div>';
      if (S.shield) h += '<div class="panel"><span class="tag">Your shield phrase</span><div>🛡️ ' + esc(S.shield) + '</div></div>';
      h += '<div class="panel"><b>Before you go: how nervous do you feel about this?</b>' + meter('before', V.before) + '<p class="muted" style="margin-top:8px">Any number is fine. Being nervous means this quest is the right size to grow from.</p></div>';
      h += '<button class="btn primary" data-a="accept"' + (V.before == null ? ' disabled' : '') + '>I accept this quest</button>';
      h += '<button class="btn" data-a="breatheFrom">Steady my breath first</button>';
      h += '<button class="btn ghost" data-a="rest">Not today</button>';
    } else if (V.stage === 'go') {
      h += '<div class="panel center"><div class="sigil" style="font-size:2.6rem">🗡️</div><p><b>Your quest is active.</b></p><p>' + esc(q.d) + '</p><p class="muted">Close the app and go. There is no time limit. It can be later today or later this week. Come back and tell the fire how it went.</p></div>';
      h += '<button class="btn primary" data-a="did">I did it</button>';
      h += '<button class="btn ghost" data-a="rest">I will try another time</button>';
    } else if (V.stage === 'after') {
      h += '<div class="panel"><b>You did it. How nervous do you feel now?</b>' + meter('after', V.after) + '</div>';
      h += '<div class="panel"><b>How did it go?</b><div class="chips">' + FEELS.map((f, i) => '<button data-a="feel" data-i="' + i + '" class="' + (V.feel === i ? 'on' : '') + '">' + f + '</button>').join('') + '</div>';
      h += '<label for="note">A private note, if you like</label><textarea id="note" data-bind="note" maxlength="200" placeholder="What happened? What would you do the same next time?">' + esc(V.note || '') + '</textarea><p class="muted">Only saved on this device.</p></div>';
      h += '<button class="btn primary" data-a="finishQuest"' + (V.after == null ? ' disabled' : '') + '>Claim my Courage</button>';
    } else if (V.stage === 'rest') {
      h += '<div class="panel center"><div class="sigil" style="font-size:2.6rem">🌙</div><p><b>Resting is not failing.</b></p><p>Knowing your limit today is a skill too. The quest will wait for you, and no progress is lost.</p><p class="muted">If this one feels too big, a smaller quest or a practice scene still moves you forward.</p></div>';
      h += '<button class="btn primary" data-a="path" data-id="' + q.p + '">Pick a smaller step</button>';
      h += '<button class="btn" data-a="go" data-n="forge">Forge a shield phrase</button>';
      h += '<button class="btn ghost" data-a="go" data-n="home">Back to camp</button>';
    }
    return h;
  },

  tools() {
    const rows = [
      ['breathe', '🌬️', 'Steady Breath', 'One minute to calm a pounding heart'],
      ['forge', '🛡️', 'Thought Forge', 'Turn a worry into a shield phrase'],
      ['cards', '🃏', 'Question Deck', 'Draw a conversation starter'],
      ['speech', '📜', 'Speech Forge', 'Plan and rehearse a talk']
    ];
    let h = '<h1>Tools of the Traveller</h1><p class="muted">Use these before a quest, or any time you feel nervous.</p>';
    rows.forEach((r) => { h += '<button class="row" data-a="go" data-n="' + r[0] + '"><span class="ico">' + r[1] + '</span><span class="txt"><b>' + r[2] + '</b><small>' + r[3] + '</small></span><span class="end">›</span></button>'; });
    return h;
  },

  breathe() {
    return '<button class="back" data-a="breatheBack">‹ Back</button><h1>Steady Breath</h1>' +
      '<p class="muted">Breathe in for 4, out for 6. The long out-breath tells your body it is safe. Five rounds, about one minute.</p>' +
      '<div class="breath-wrap"><div class="breath" id="breath"></div></div><div class="breath-text" id="breathText">Ready when you are</div>' +
      '<button class="btn primary" data-a="startBreath" id="breathBtn">Begin</button>';
  },

  forge() {
    let h = '<button class="back" data-a="go" data-n="tools">‹ Tools</button><h1>Thought Forge</h1>';
    if (V.w == null) {
      h += '<p class="muted">Worried thoughts feel like facts, but they are guesses. Pick the one that sounds most like you right now.</p>';
      WORRIES.forEach((w, i) => { h += '<button class="opt" data-a="worry" data-i="' + i + '">"' + esc(w.w) + '"</button>'; });
    } else {
      const w = WORRIES[V.w];
      h += '<div class="panel"><span class="tag">The worry</span><div>"' + esc(w.w) + '"</div></div>';
      h += '<p class="muted">Here are truer, kinder ways to see it. Which one feels most real to you? There is no wrong choice.</p>';
      w.a.forEach((a, i) => { h += '<button class="opt" data-a="shield" data-i="' + i + '">🛡️ ' + esc(a) + '</button>'; });
      h += '<label for="own">Or write your own</label><input type="text" id="own" data-bind="own" maxlength="90" placeholder="In your own words" value="' + esc(V.own || '') + '">';
      h += '<button class="btn" data-a="shieldOwn">Use my own words</button>';
      h += '<button class="btn ghost" data-a="go" data-n="forge">Pick a different worry</button>';
    }
    return h;
  },

  cards() {
    const c = V.c == null ? null : CARDS[V.c];
    return '<button class="back" data-a="go" data-n="tools">‹ Tools</button><h1>Question Deck</h1>' +
      '<p class="muted">Open questions people enjoy answering. Draw one, keep it in your pocket, and use it today.</p>' +
      '<div class="panel bigcard">' + (c ? '"' + esc(c) + '"' : '<span class="muted">Tap to draw a card</span>') + '</div>' +
      '<button class="btn primary" data-a="draw">' + (c ? 'Draw another' : 'Draw a card') + '</button>' +
      '<div class="panel" style="margin-top:14px"><span class="tag">The catch game</span><div>1. Answer the question.<br>2. Add one small detail.<br>3. Throw a question back: "What about you?"</div></div>';
  },

  speech() {
    const sp = S.speech;
    const f = (k, label, ph, area) => '<label for="sp_' + k + '">' + label + '</label>' + (area
      ? '<textarea id="sp_' + k + '" data-speech="' + k + '" maxlength="300" placeholder="' + ph + '">' + esc(sp[k]) + '</textarea>'
      : '<input type="text" id="sp_' + k + '" data-speech="' + k + '" maxlength="80" placeholder="' + ph + '" value="' + esc(sp[k]) + '">');
    return '<button class="back" data-a="go" data-n="tools">‹ Tools</button><h1>Speech Forge</h1>' +
      '<p class="muted">Every good talk has the same bones: a hook, three points, and a clear ending. Write short notes, not full sentences. It saves as you type.</p>' +
      '<div class="panel">' +
      f('topic', 'Topic', 'What is your talk about?') +
      f('hook', 'Hook · grab attention', 'A question, a surprising fact, or a tiny story', true) +
      f('p1', 'Point 1', 'Your first idea', true) +
      f('p2', 'Point 2', 'Your second idea', true) +
      f('p3', 'Point 3', 'Your third idea', true) +
      f('close', 'Ending · one line they will remember', 'Sum it up, then say thank you', true) +
      '</div><button class="btn primary" data-a="rehearse">Rehearse with cue cards</button>' +
      '<p class="muted" style="margin-top:10px">Rehearsing out loud, standing up, is worth far more than reading it in your head.</p>';
  },

  rehearse() {
    const cards = speechCards();
    if (V.finished) {
      return '<h1>Rehearsal complete</h1><div class="timer">' + fmt(V.secs) + '</div><p class="center muted">Your time</p>' +
        '<div class="panel"><b>Quick self-check</b><p class="muted">Tick what you managed. Blanks are just targets for next time.</p>' +
        ['I said it out loud', 'I stood up', 'I slowed down and paused', 'I looked up from my notes'].map((c) => '<label class="check"><input type="checkbox">' + c + '</label>').join('') + '</div>' +
        '<button class="btn primary" data-a="finishRehearse">Claim my Courage</button>';
    }
    const c = cards[V.i];
    return '<button class="back" data-a="go" data-n="speech">‹ Stop</button><div class="dots">' + cards.map((_, i) => '<i class="' + (i <= V.i ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<div class="timer" id="timer">' + fmt(V.secs) + '</div>' +
      '<span class="tag">' + c[0] + '</span><div class="panel bigcard">' + esc(c[1]) + '</div>' +
      '<p class="muted center">Stand up and say this part out loud. Take your time.</p>' +
      '<button class="btn primary" data-a="nextCard">' + (V.i + 1 < cards.length ? 'Next card' : 'Finish') + '</button>';
  },

  chronicle() {
    const quests = S.log.filter((e) => e.type === 'quest');
    const avg = (k) => quests.length ? (quests.reduce((n, e) => n + (e[k] || 0), 0) / quests.length) : 0;
    const b = avg('before'), a = avg('after');
    let h = '<h1>Your Chronicle</h1>';
    h += '<div class="stats"><div class="stat"><b>' + quests.length + '</b><small>Quests done</small></div><div class="stat"><b>' + Object.keys(S.trials).length + '</b><small>Scenes practised</small></div><div class="stat"><b>' + S.courage + '</b><small>Courage</small></div></div>';
    if (quests.length) {
      h += '<div class="panel"><span class="tag">Your nerves, on average</span>' + nbar('Before', b, '') + nbar('After', a, 'after') +
        '<p class="muted" style="margin-top:10px">' + (a < b ? 'Your nerves drop from about ' + b.toFixed(1) + ' to ' + a.toFixed(1) + ' once you act. That is your brain learning these moments are safe.' : 'Some quests stay nerve-racking for a while. That is normal. Repeating the same quest is what brings the number down.') + '</p></div>';
    } else {
      h += '<div class="panel center"><p>Your story has not been written yet.</p><p class="muted">Finish a real-world quest and it will appear here, with how nervous you felt before and after.</p></div>';
    }
    if (S.log.length) {
      h += '<h3>Recent deeds</h3><div class="panel">';
      S.log.slice(0, 30).forEach((e) => {
        let when = ''; try { when = new Date(e.d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch (x) { /* ignore */ }
        h += '<div class="entry"><div class="when">' + esc(when) + '</div><div>' + esc(e.title) + '</div>';
        if (e.type === 'quest') h += nbar('Before', e.before, '') + nbar('After', e.after, 'after') + (e.feel ? '<div class="muted">' + esc(e.feel) + '</div>' : '') + (e.note ? '<div class="muted">"' + esc(e.note) + '"</div>' : '');
        h += '</div>';
      });
      h += '</div>';
    }
    return h;
  },

  guide() {
    return '<h1>The Guide</h1>' +
      '<div class="panel"><h2>How to play</h2><p>1. Pick a path: greeting, small talk, or speaking.</p><p>2. Practise a scene in the game. Nothing is at stake there.</p><p>3. Take a real-world quest. Start with an Ember (small) and work up to Flame and Blaze.</p><p>4. Rate your nerves before and after. Watch the numbers in your Chronicle fall over time.</p></div>' +
      '<div class="panel"><h2>Why it works</h2><p><b>Small steps.</b> Doing a slightly scary thing, again and again, teaches your brain it is safe. Big leaps are not needed.</p><p><b>Practise first.</b> Rehearsing a moment makes the real one feel familiar.</p><p><b>Effort counts, not results.</b> You earn Courage for trying, however it went.</p><p><b>You are in charge.</b> You choose every quest. There are no streaks, timers, punishments or leaderboards.</p><p><b>Quiet is fine.</b> The goal is not to become loud. It is to be able to connect when you want to.</p></div>' +
      '<div class="panel"><h2>Stay safe</h2><p>Quests are for everyday places: home, school, clubs and shops. They are never about meeting strangers alone or talking to strangers online.</p><p>This game is a practice tool, not a doctor or a therapist. If worry is stopping you from going to school, sleeping or eating, or you often feel very low, please talk to a parent, teacher, school counsellor or doctor. Asking for help is a Blaze-level act of courage.</p></div>' +
      '<div class="panel"><h2>For parents</h2><p>The game uses ideas commonly used to help shy and socially anxious teenagers: gradual step-by-step practice, rehearsing skills, kinder self-talk, slow breathing, and praise for effort. It has not been reviewed by a clinician and does not replace professional help.</p><p>Please do not push or count quests. Asking "what did you notice?" helps more than "did you do it?"</p><p>Nothing leaves this device. There are no accounts, ads or tracking.</p></div>' +
      '<div class="panel"><h2>Your hero</h2><label for="nm">Hero name (a nickname, never your full name)</label><input type="text" id="nm" data-bind="name" maxlength="16" value="' + esc(S.name) + '"><button class="btn" data-a="rename">Save name</button><button class="btn ghost" data-a="reset">Erase all progress</button></div>';
  }
};

function vIntro() {
  return '<div class="hero"><div class="sigil">🔥</div><h1>Poom<br>the Social Animal</h1><p class="muted">A quest for the quiet ones</p></div>' +
    '<div class="panel"><p>Somewhere inside every quiet person is a voice worth hearing.</p><p>This is a training journey with three paths: <b>greeting</b>, <b>small talk</b> and <b>speaking to a crowd</b>. You practise in the game, then take small quests in real life, at your own pace.</p><p class="muted">Nothing here can be failed, and everything stays on this device.</p></div>' +
    '<div class="panel"><label for="nm">Name your hero (a nickname, never your full name)</label><input type="text" id="nm" data-bind="name" maxlength="16" placeholder="Wanderer" autocomplete="off"></div>' +
    '<button class="btn primary" data-a="begin">Begin the journey</button>';
}

function meter(key, val) {
  let h = '<div class="meter">';
  for (let i = 0; i <= 10; i++) h += '<button data-a="rate" data-k="' + key + '" data-i="' + i + '" class="' + (val === i ? 'on' : '') + '" aria-label="' + i + ' out of 10">' + i + '</button>';
  return h + '</div><div class="meter-labels"><span>0 · calm</span><span>10 · very nervous</span></div>';
}
function nbar(label, val, cls) { return '<div class="nbar"><span>' + label + '</span><div class="nbar-track"><i class="' + cls + '" style="width:' + Math.round((val || 0) * 10) + '%"></i></div><b>' + (Math.round((val || 0) * 10) / 10) + '</b></div>'; }
function fmt(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function speechCards() {
  const sp = S.speech;
  return [['Hook', sp.hook], ['Point 1', sp.p1], ['Point 2', sp.p2], ['Point 3', sp.p3], ['Ending', sp.close]].map((c) => [c[0], c[1].trim() || '(Nothing written yet. Make it up as you go!)']);
}

// ---------- drawing ----------
function render() {
  const started = S.intro;
  $('top').hidden = !started; $('nav').hidden = !started;
  $('app').innerHTML = started ? (VIEWS[V.n] || VIEWS.home)() : vIntro();
  if (started) {
    const i = rankIndex(S.courage), cur = RANKS[i], nxt = RANKS[i + 1];
    $('rankName').textContent = cur[1];
    $('courageNum').textContent = S.courage + ' Courage' + (nxt ? ' · next rank at ' + nxt[0] : '');
    $('rankBar').style.width = (nxt ? Math.min(100, Math.round((S.courage - cur[0]) / (nxt[0] - cur[0]) * 100)) : 100) + '%';
    const tab = { home: 'home', path: 'home', trial: 'home', quest: 'home', chronicle: 'chronicle', guide: 'guide' }[V.n] || 'tools';
    document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.n === tab));
  }
  $('soundBtn').classList.toggle('off', !S.sound);
}

// ---------- actions ----------
const A = {
  go(d) { go({ n: d.n }); },
  sound() { S.sound = !S.sound; save(); render(); if (S.sound) sfx.good(); },
  closeBanner() { $('banner').hidden = true; const t = bannerThen; bannerThen = null; if (t) t(); },
  begin() { S.name = (V.name || '').trim().slice(0, 16); S.intro = true; save(); sfx.win(); go({ n: 'home' }); },
  rename() { S.name = (V.name || '').trim().slice(0, 16); save(); sfx.good(); render(); },
  reset() {
    if (window.confirm('Erase all progress on this device? This cannot be undone.')) {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      S = fresh(); go({ n: 'home' });
    }
  },
  path(d) { go({ n: 'path', id: d.id }); },

  trial(d) { const t = TRIALS.find((x) => x.id === d.id); go({ n: 'trial', id: d.id, r: 0, score: 0, pick: null, order: shuffle(t.r[0].o.length) }); },
  pick(d) {
    const t = TRIALS.find((x) => x.id === V.id), i = +d.i, sc = t.r[V.r].o[i][1];
    V.pick = i; V.score += sc;
    (sc === 2 ? sfx.good : sc === 1 ? sfx.ok : sfx.soft)();
    render();
  },
  nextRound() {
    const t = TRIALS.find((x) => x.id === V.id);
    if (V.r + 1 < t.r.length) { V.r++; V.pick = null; V.order = shuffle(t.r[V.r].o.length); render(); window.scrollTo(0, 0); return; }
    const max = t.r.length * 2;
    const stars = V.score >= max - 1 ? 3 : V.score >= max / 2 ? 2 : 1;
    const prev = S.trials[t.id] || 0;
    const pts = stars > prev ? (stars - prev) * 5 : 2;
    if (stars > prev) S.trials[t.id] = stars;
    if (!prev) logEntry({ type: 'trial', title: 'Practised the scene "' + t.t + '"' });
    V.finished = true; V.stars = stars;
    celebrate(pts, '', () => { render(); window.scrollTo(0, 0); });
  },

  quest(d) { go({ n: 'quest', id: d.id, stage: 'before', before: null, after: null, feel: null, note: '' }); },
  rate(d) { V[d.k] = +d.i; sfx.tap(); render(); },
  accept() { if (V.before == null) return; V.stage = 'go'; sfx.bell(); render(); window.scrollTo(0, 0); },
  did() { V.stage = 'after'; sfx.good(); render(); window.scrollTo(0, 0); },
  rest() { V.stage = 'rest'; sfx.soft(); render(); window.scrollTo(0, 0); },
  feel(d) { V.feel = +d.i; sfx.tap(); render(); },
  finishQuest() {
    if (V.after == null) return;
    const q = QUESTS.find((x) => x.id === V.id);
    S.done[q.id] = (S.done[q.id] || 0) + 1;
    logEntry({ type: 'quest', id: q.id, title: q.t, before: V.before, after: V.after, feel: V.feel == null ? '' : FEELS[V.feel], note: (V.note || '').trim().slice(0, 200) });
    const drop = V.before - V.after;
    const extra = drop > 0 ? 'Your nerves fell by ' + drop + '. That is courage at work.' : 'You acted while nervous. That is what courage is.';
    celebrate(TIERS[q.tier][2], extra, () => go({ n: 'path', id: q.p }));
  },

  breatheFrom() { go({ n: 'breathe', back: Object.assign({}, V) }); },
  breatheBack() { go(V.back || { n: 'tools' }); },
  startBreath() {
    const btn = $('breathBtn'); if (btn) btn.hidden = true;
    let round = 0;
    const back = V.back;
    const cycle = () => {
      const b = $('breath'), t = $('breathText'); if (!b) return;
      if (round >= 5) {
        S.breaths++; save(); t.textContent = 'Well done';
        celebrate(3, 'Your body is calmer now.', () => go(back || { n: 'tools' }));
        return;
      }
      round++;
      b.className = 'breath in'; t.textContent = 'Breathe in… (' + round + ' of 5)'; tone(262, 3.5, 'sine', 0.025);
      timers.push(setTimeout(() => {
        const b2 = $('breath'), t2 = $('breathText'); if (!b2) return;
        b2.className = 'breath out'; t2.textContent = 'Breathe out slowly…'; tone(196, 5.5, 'sine', 0.025);
        timers.push(setTimeout(cycle, 6000));
      }, 4000));
    };
    cycle();
  },

  worry(d) { V.w = +d.i; V.own = ''; sfx.tap(); render(); window.scrollTo(0, 0); },
  shield(d) { setShield(WORRIES[V.w].a[+d.i]); },
  shieldOwn() { const t = (V.own || '').trim(); if (t) setShield(t.slice(0, 90)); },

  draw() { let n; do { n = Math.floor(Math.random() * CARDS.length); } while (n === V.c); V.c = n; sfx.tap(); render(); },

  rehearse() {
    go({ n: 'rehearse', i: 0, secs: 0 });
    timers.push(setInterval(() => { V.secs++; const el = $('timer'); if (el) el.textContent = fmt(V.secs); }, 1000));
  },
  nextCard() {
    if (V.i + 1 < speechCards().length) { V.i++; sfx.tap(); render(); return; }
    clearTimers(); V.finished = true; sfx.good(); render(); window.scrollTo(0, 0);
  },
  finishRehearse() {
    S.rehearsals++;
    logEntry({ type: 'rehearse', title: 'Rehearsed a talk' + (S.speech.topic.trim() ? ' on "' + S.speech.topic.trim() + '"' : '') + ' (' + fmt(V.secs) + ')' });
    celebrate(15, 'Every rehearsal makes the real talk easier.', () => go({ n: 'speech' }));
  }
};
function setShield(text) {
  S.shield = text; save();
  logEntry({ type: 'forge', title: 'Forged a shield phrase' });
  celebrate(5, '🛡️ ' + esc(text), () => go({ n: 'home' }));
}

// ---------- wiring ----------
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]');
  if (!el || el.disabled) return;
  // remember anything typed before the screen redraws
  document.querySelectorAll('[data-bind]').forEach((f) => { V[f.dataset.bind] = f.value; });
  const fn = A[el.dataset.a];
  if (fn) { if (!['pick', 'rate', 'feel', 'draw', 'nextCard'].includes(el.dataset.a)) sfx.tap(); fn(el.dataset); }
});
document.addEventListener('input', (ev) => {
  const k = ev.target.dataset && ev.target.dataset.speech;
  if (k) { S.speech[k] = ev.target.value; save(); }
});
render();
