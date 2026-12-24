import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { routes } from './app.routes';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
async function until(ok: () => boolean): Promise<void> {
  for (let i = 0; i < 60 && !ok(); i++) await wait(50);
  expect(ok()).toBeTrue();
}

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let el: HTMLElement;
  const showing = (view: string) => () => !!el.querySelector(`#v-${view}.on`);

  async function open(url: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter(routes)]
    }).compileComponents();
    await TestBed.inject(Router).navigateByUrl(url);
    fixture = TestBed.createComponent(AppComponent);
    el = fixture.nativeElement;
    document.body.appendChild(el);
    fixture.autoDetectChanges();
  }

  beforeEach(() => sessionStorage.setItem('jg-boarded', '1'));
  afterEach(() => fixture.destroy());

  it('opens on Home', async () => {
    await open('/');
    await until(showing('home'));
    expect(el.querySelector('app-rocketrealm')).toBeNull();
  });

  it('opens each page from its address', async () => {
    await open('/professional');
    await until(showing('work'));
  });

  it('opens My Work at Contact from /contact', async () => {
    await open('/contact');
    await until(showing('work'));
    expect(TestBed.inject(Location).path()).toBe('/contact');
  });

  it('sends unknown addresses to Home', async () => {
    await open('/nowhere');
    await until(showing('home'));
  });

  it('updates the address, and shows the live sections only on The Human Side', async () => {
    await open('/');
    await until(showing('home'));
    el.querySelector<HTMLElement>('#nav [data-go=human]')!.click();
    await until(showing('human'));
    await until(() => TestBed.inject(Location).path() === '/human');
    await until(() => !!el.querySelector('app-rocketrealm') && !!el.querySelector('app-lego-section'));

    await wait(1200);
    await TestBed.inject(Router).navigateByUrl('/');
    await until(showing('home'));
    await until(() => !el.querySelector('app-lego-section'));
  });
});
