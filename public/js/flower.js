// The flower behind the pages: a calm picture that shows how your plant feels.
//   const flower = startFlower(box);
//   flower.show('thirsty', 0.4);   life goes from 0 (dry) to 1 (healthy)
// The pictures are in img/flower: thirsty-1 is very dry, thirsty-3 is almost healthy.
function startFlower(box) {
  let now = '';

  function picture(mood, life) {
    const wide = box.clientHeight < box.clientWidth; // the top of the tasks and of the profile
    if (mood === 'xray') return 'xray';
    if (!['thirsty', 'pest', 'soil_issue'].includes(mood)) return wide ? 'wide-4' : 'healthy-3';
    const level = life < 0.4 ? 1 : life < 0.75 ? 2 : 3;
    return wide ? 'wide-' + level : mood + '-' + level;
  }

  return {
    show(mood, life) {
      const name = picture(mood, life);
      if (name === now) return;
      now = name;
      const image = new Image();
      image.alt = '';
      // the new picture comes softly over the old one
      image.onload = function () {
        if (name !== now) return;
        const old = [...box.children];
        box.append(image);
        image.getBoundingClientRect(); // so the browser sees the start of the change
        image.className = 'on';
        setTimeout(() => old.forEach(one => one.remove()), 600);
      };
      image.src = `img/flower/${name}.webp`;
    }
  };
}
