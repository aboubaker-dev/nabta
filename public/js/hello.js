if (sayHello && !isLeaving) {
  const petals = [0, 45, 90, 135, 180, 225, 270, 315]
    .map(turn => `<ellipse cx="100" cy="40" rx="9" ry="15" transform="rotate(${turn} 100 56)"/>`).join('');

  const hello = document.createElement('div');
  hello.className = 'hello';
  hello.setAttribute('aria-hidden', 'true');
  hello.innerHTML = `
    <svg viewBox="0 0 200 270">
      <ellipse class="shadow" cx="100" cy="262" rx="46" ry="6"/>
      <g class="walk"><g class="jump">
        <!-- each part of the stem holds the next one, so it bends like a real one -->
        <g class="bend one">
          <path class="stem" d="M100 196V158"/>
          <g class="bend two">
            <path class="stem" d="M100 158V120"/>
            <path class="leaf" d="M100 146C98 126 82 118 60 120C62 140 78 150 100 146z"/>
            <g class="bend three">
              <path class="stem" d="M100 120V84"/>
              <path class="leaf light" d="M100 116C102 98 116 90 138 92C136 110 122 120 100 116z"/>
              <g class="flower"><g class="petals">${petals}</g><circle cx="100" cy="56" r="11"/></g>
            </g>
          </g>
        </g>
        <path class="pot" d="M66 206h68l-8 48a8 8 0 0 1-8 6H82a8 8 0 0 1-8-6z"/>
        <rect class="pot-top" x="60" y="190" width="80" height="20" rx="8"/>
        <g class="eyes"><circle cx="89" cy="226" r="3.500"/><circle cx="111" cy="226" r="3.500"/></g>
        <path class="smile" d="M93 235q7 7 14 0"/>
      </g></g>
    </svg>
    <p class="logo">nabta</p>`;
  document.body.append(hello);

  const close = () => {
    sessionStorage.setItem('hello', 'done');
    document.documentElement.classList.remove('opening');
    hello.remove();
  };
  document.documentElement.classList.add('hello-on');
  hello.addEventListener('animationend', event => { if (event.target === hello) close(); });
  hello.addEventListener('click', close); // a touch skips it

  // make the whole animation last 3 seconds
  const main = hello.getAnimations()[0];
  if (main) {
    const speed = main.effect.getComputedTiming().endTime / 3000;
    hello.getAnimations({ subtree: true }).forEach(a => a.playbackRate = speed);
  }

  setTimeout(close, 4000); // backup
}