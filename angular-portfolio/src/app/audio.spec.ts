/** From public/jg/js/audio.js, loaded through "scripts" in angular.json. */
declare const JG_AUDIO: { play(fn: (c: AudioContext) => void, late?: number): void };

/** Stands in for the browser's sound. It starts only while `allowed`, as a real one does only after a tap. */
class FakeContext extends EventTarget {
  static allowed = false;
  static made: FakeContext[] = [];
  state = 'suspended';
  currentTime = 0;
  constructor() { super(); FakeContext.made.push(this); }
  async resume(): Promise<void> { if (FakeContext.allowed) this.become('running'); }
  async suspend(): Promise<void> { this.become('suspended'); }
  become(state: string): void { this.state = state; this.dispatchEvent(new Event('statechange')); }
}
// Before any test taps the page, because the engine is made on the first tap and then kept.
(window as unknown as { AudioContext: unknown }).AudioContext = FakeContext;

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const tap = async () => { window.dispatchEvent(new Event('click')); await wait(0); };

describe('JG_AUDIO', () => {
  beforeEach(async () => { FakeContext.allowed = false; await tap(); FakeContext.made[0].become('suspended'); });
  afterEach(() => { FakeContext.allowed = false; FakeContext.made[0].become('suspended'); });

  it('is one engine, however often the page is tapped', async () => {
    await tap(); await tap();
    expect(FakeContext.made.length).toBe(1);
  });

  it('plays a sound asked for just before sound is on, and drops one that is too old', async () => {
    const soon = jasmine.createSpy('soon'), old = jasmine.createSpy('old'), never = jasmine.createSpy('never');
    JG_AUDIO.play(old, 0.05);
    JG_AUDIO.play(never);
    await wait(120);
    JG_AUDIO.play(soon, 0.4);
    FakeContext.allowed = true;
    await tap();
    expect(soon).toHaveBeenCalledTimes(1);
    expect(old).not.toHaveBeenCalled();
    expect(never).not.toHaveBeenCalled();
  });

  it('comes back on the next tap after the phone stops it', async () => {
    FakeContext.allowed = true;
    await tap();
    FakeContext.made[0].become('interrupted');
    const quiet = jasmine.createSpy('quiet'), back = jasmine.createSpy('back');
    JG_AUDIO.play(quiet);
    await tap();
    JG_AUDIO.play(back);
    expect(quiet).not.toHaveBeenCalled();
    expect(back).toHaveBeenCalledTimes(1);
  });
});
