// Speaking turns, and signing in with a code sent by email to get more of them. Only a server like ours has
// these. On a plain static host nothing of this shows. Tapping never needs a turn.
import { canListen } from './listen.js';

const $ = (id) => document.getElementById(id);

// words() gives the texts in the player's language. onSpeak(yes) says whether they can speak right now.
export function createAccount(words, onSpeak) {
  let me = {},
    step = '', // '', 'email' or 'code'
    note = '',
    email = '',
    busy = false;

  function draw() {
    const w = words();
    const offer = me.signIn && !me.email;
    $('turns').textContent = me.over ? w.over : me.turns ? `${w.turns}: ${me.turns}` : '';
    $('signIn').textContent = me.email ? w.out : w.more;
    $('signIn').hidden = !(me.email || (offer && !step));
    $('codeForm').hidden = !(offer && step);
    $('codeInput').placeholder = step === 'code' ? w.code : w.email;
    $('codeInput').setAttribute('aria-label', step === 'code' ? w.code : w.email);
    $('codeSend').textContent = step === 'code' ? w.enter : w.send;
    $('codeSend').disabled = busy;
    $('codeNote').textContent = step && offer ? w[note || (step === 'code' ? 'sent' : 'note')] : '';
    $('account').hidden = !(me.over || me.turns || offer || me.email);
  }
  async function refresh() {
    me = (await canListen()) ?? {};
    onSpeak(me.ready === true);
    draw();
  }
  async function post(path, body) {
    busy = true;
    draw();
    try {
      const r = await fetch(`api/auth/${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      return r.status;
    } catch {
      return 0;
    } finally {
      busy = false;
    }
  }
  function ask(next, why = '') {
    step = next;
    note = why;
    const input = $('codeInput');
    input.value = '';
    input.type = next === 'code' ? 'text' : 'email';
    input.inputMode = next === 'code' ? 'numeric' : 'email';
    input.autocomplete = next === 'code' ? 'one-time-code' : 'email';
    input.maxLength = next === 'code' ? 6 : 254;
    draw();
    if (next) input.focus();
  }

  $('signIn').onclick = async () => {
    if (!me.email) return ask('email');
    await post('sign-out', {});
    refresh();
  };
  $('codeForm').onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const value = $('codeInput').value.trim();
    if (step === 'email') {
      email = value;
      const status = await post('email-otp/send-verification-otp', {
        email,
        lang: document.documentElement.lang.slice(0, 2),
      });
      if (status === 200) return ask('code');
      note = 'busy';
      return draw();
    }
    const status = await post('sign-in/email-otp', { email, otp: value });
    if (status === 200) {
      ask('');
      return refresh();
    }
    // A used-up or old code needs a new one, so start again from the email.
    if (status === 403) return ask('email', 'wrong');
    note = status === 429 || !status ? 'busy' : 'wrong';
    draw();
  };
  return { draw, refresh };
}
