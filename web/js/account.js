// Signing in with a code sent by email, and how many speaking turns are left. Only a server that is set up for it
// asks for this. On a plain static host nothing of this shows, and the game starts straight away.
import { canListen } from './listen.js';

const $ = (id) => document.getElementById(id);

// words() gives the texts in the player's language. onChange(speak, play) says what the player can do now.
export function createAccount(words, onChange) {
  let me = {},
    step = 'email', // or 'code'
    note = '',
    email = '',
    busy = false;

  function draw() {
    const w = words();
    const ask = me.signIn && !me.email;
    $('turns').textContent = ask ? w.first : me.over ? w.over : me.turns ? `${w.turns}: ${me.turns}` : '';
    $('accountLink').textContent = me.email ? w.out : w.email; // back, to correct a mistyped address
    $('accountLink').hidden = !(me.email || (ask && step === 'code'));
    $('codeForm').hidden = !ask;
    $('codeInput').placeholder = step === 'code' ? w.code : w.email;
    $('codeInput').setAttribute('aria-label', step === 'code' ? w.code : w.email);
    $('codeSend').textContent = step === 'code' ? w.enter : w.send;
    $('codeSend').disabled = busy;
    $('codeNote').textContent = ask ? w[note || (step === 'code' ? 'sent' : 'note')] : '';
    $('account').hidden = !(ask || me.over || me.turns || me.email);
  }
  async function refresh() {
    me = (await canListen()) ?? {};
    onChange(me.ready === true, !me.signIn || Boolean(me.email));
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
    if (next === 'code') input.focus();
  }

  $('accountLink').onclick = async () => {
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
      ask('email');
      return refresh();
    }
    // A used-up or old code needs a new one, so start again from the email.
    if (status === 403) return ask('email', 'wrong');
    note = status === 429 || !status ? 'busy' : 'wrong';
    draw();
  };
  ask('email');
  return { draw, refresh };
}
