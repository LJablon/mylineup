// End-to-end flows through the real app routes (src/app) with expo-router's test renderer.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { WORLD_POOLS } from '../lib/directory';
import { globeScene, home } from '../lib/globe';
import { Alert } from 'react-native';
import { PARKS, sessionsFor } from '../lib/catalog';
import { dsrtVideoPresentation, needsDsrtDirection, selectDsrtDirection } from '../lib/dsrt';
import { addDays, isoDay } from '../lib/engine';
import { formatDate } from '../lib/format';

jest.setTimeout(20000);

const date = addDays(isoDay(new Date()), 1); // the app's default search date
const pssc = sessionsFor(PARKS[0], date);
const slabs = pssc[5];

async function openApp(url: string, ready: string | RegExp = 'Pilot preview ↗') {
  await renderRouter('./src/app', { initialUrl: url });
  await waitFor(() => expect(screen.getAllByText(ready).length).toBeGreaterThan(0));
}

beforeEach(async () => {
  await require('@react-native-async-storage/async-storage').clear();
});

it('Discover shows the search card and the daily deals', async () => {
  await openApp('/');
  expect(screen.getByText(/next wave\./)).toBeTruthy();
  expect(screen.getByText('Find sessions')).toBeTruthy();
  expect(screen.getByText('Daily Deals 🔥')).toBeTruthy();
  await fireEvent.press(screen.getByText('Find sessions'));
  await waitFor(() => expect(screen).toHavePathname('/sessions'));
});

it('jumps to a date in another month from the calendar', async () => {
  const longDate = (d: string) => formatDate(d, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const target = `${addDays(`${date.slice(0, 7)}-01`, 31).slice(0, 7)}-15`;
  await openApp('/sessions');
  await fireEvent.press(screen.getByLabelText('Choose a date'));
  await fireEvent.press(screen.getByLabelText('Next month'));
  await fireEvent.press(screen.getByLabelText(longDate(target)));
  expect(screen.queryByLabelText('Next month')).toBeNull();
  expect(screen.getByText(formatDate(target, { month: 'long', day: 'numeric' }))).toBeTruthy();
});

it('does not let a past surf be logged on a future date', async () => {
  const today = isoDay(new Date());
  await openApp('/log', 'Surf date');
  await fireEvent.press(screen.getByLabelText(/^Surf date: /));
  expect(screen.getByLabelText('Next month')).toBeDisabled();
  expect(screen.getByLabelText(formatDate(today, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))).toBeEnabled();
});

it('compares up to three waves and blocks a fourth', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await openApp('/sessions');
  await fireEvent.press(screen.getByLabelText('Show sessions for Palm Springs Surf Club'));
  const boxes = screen.getAllByRole('checkbox');
  for (const box of boxes.slice(0, 3)) await fireEvent.press(box);
  expect(screen.getByText('3 of 3 to compare')).toBeTruthy();
  await fireEvent.press(boxes[3]);
  expect(alert).toHaveBeenCalledWith('Compare up to 3 sessions at a time.');
  await fireEvent.press(screen.getByText('Compare waves'));
  await waitFor(() => expect(screen).toHavePathname('/compare'));
  expect(screen.getByText('See the waves. Find your fit.')).toBeTruthy();
  expect(screen.getByText('Waikiki Wave')).toBeTruthy();
  expect(screen.getByText('Intermediate A-Frames')).toBeTruthy();
  expect(screen.getByText('Advanced A-Frames')).toBeTruthy();
  // YouTube clips play inside the card: full width, and identified so YouTube does not refuse them.
  for (const embed of screen.getAllByTestId('webview')) {
    expect(embed.props.source.uri).toContain('youtube-nocookie.com/embed/');
    expect(embed.props.source.headers.Referer).toBe('https://com.mylineup.app');
    expect(embed.props.containerStyle).toMatchObject({ alignSelf: 'stretch' });
  }
});

it('favorites a session and a pool, and lists them under Saved', async () => {
  await openApp('/sessions');
  await fireEvent.press(screen.getByLabelText('Show sessions for Palm Springs Surf Club'));
  await fireEvent.press(screen.getByLabelText(`Favorite Palm Springs Surf Club 4:00 PM 5 Slabs`));
  await fireEvent.press(screen.getByLabelText('Save DSRT Surf'));
  await act(() => require('expo-router').router.navigate('/lineup'));
  await waitFor(() => expect(screen).toHavePathname('/lineup'));
  await fireEvent.press(screen.getByRole('tab', { name: /Saved/ }));
  expect(screen.getByText('Favorite sessions')).toBeTruthy();
  expect(screen.getByLabelText(/5 Slabs at Palm Springs Surf Club/)).toBeTruthy();
  expect(screen.getByLabelText('Unsave DSRT Surf')).toBeTruthy();
});

it('shows wave details with the operator video and books in demo mode', async () => {
  await openApp(`/wave/${encodeURIComponent(slabs.id)}`, '5 Slabs');
  expect(screen.getByText(/· Exact setting$/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Play wave video'));
  expect(screen.getByTestId('webview').props.source.uri).toContain('youtube-nocookie.com/embed/qFZaN11ha6c');

  await fireEvent.press(screen.getByText('Book this session'));
  await waitFor(() => expect(screen).toHavePathname(`/reserve/${slabs.id}`));
  await fireEvent.press(screen.getByText('Book · demo checkout'));
  expect(await screen.findByText('Enter the name for this booking.')).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText('Name'), 'Test Surfer');
  await fireEvent.changeText(screen.getByLabelText('Email'), 'test@example.com');
  await fireEvent.changeText(screen.getByLabelText('Phone'), '5550100199');
  await fireEvent.press(screen.getByText('Book · demo checkout'));
  await waitFor(() => expect(screen).toHavePathname('/lineup'));
  expect(screen.getByText('Confirmed')).toBeTruthy();
  expect(screen.getByText(/#DEMO-/)).toBeTruthy();
});

it('asks DSRT surfers to choose a side, then shows the mirrored preview', async () => {
  // Find a DSRT session where one bookable side is shown as a mirrored copy of DSRT's original clip.
  const pick = sessionsFor(PARKS[1], date)
    .filter(needsDsrtDirection)
    .flatMap((s) => s.directionOptions!.filter((d) => d.offered && d.spots).map((d) => ({ s, d, side: selectDsrtDirection(s, d.direction) })))
    .find(({ side }) => dsrtVideoPresentation(side)?.mirrored)!;
  await openApp(`/wave/${encodeURIComponent(pick.s.id)}`, 'Which side would you like to surf?');
  await waitFor(() => expect(screen).toHavePathname(`/direction/${pick.s.id}`));
  expect(screen.getByText('Which side would you like to surf?')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(`${pick.d.direction}: ${pick.d.spots} spots available`));
  await waitFor(() => expect(screen).toHavePathname(`/wave/${pick.side.id}`));
  expect(screen.getByText(/Mirrored from DSRT’s original video\./)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Play wave video'));
  expect(screen.getByTestId('mirrored-video')).toBeTruthy();
  // DSRT books on its own calendar.
  await fireEvent.press(screen.getByText('Book this session'));
  expect(await screen.findByText('Book at DSRT Surf')).toBeTruthy();
});

it('logs a past surf with a Flowstate clip and links to the clip finder', async () => {
  await openApp('/lineup');
  await fireEvent.press(screen.getByText('+ Add a past surf'));
  await waitFor(() => expect(screen).toHavePathname('/log'));
  // The runner may be a day ahead of the pool. Pick an unambiguously past surf.
  const lastMonth = addDays(isoDay(new Date()).slice(0, 7) + '-01', -7);
  await fireEvent.press(screen.getByLabelText(/^Surf date:/));
  await fireEvent.press(screen.getByLabelText('Previous month'));
  await fireEvent.press(screen.getByLabelText(formatDate(lastMonth, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })));
  await fireEvent.changeText(screen.getByLabelText('Session video link · Flowstate or Surfeye (optional)'), 'https://example.com/x');
  await fireEvent.press(screen.getByText('Save surf log'));
  expect(screen.getByText('Use an HTTPS share link from flowstate.zone or surfeye.video.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Session video link · Flowstate or Surfeye (optional)'), 'https://flowstate.zone/en/share/abc');
  await fireEvent.changeText(screen.getByLabelText('How was it?'), 'Glassy.');
  await fireEvent.press(screen.getByText('Save surf log'));
  await waitFor(() => expect(screen).toHavePathname('/lineup'));
  await fireEvent.press(screen.getByRole('tab', { name: /Past/ }));
  expect(screen.getByText('Glassy.')).toBeTruthy();
  expect(screen.getByText('Watch session ↗')).toBeTruthy();
  expect(screen.getByText('Find your clips on Flowstate ↗')).toBeTruthy();
});

it('replaces globe selections with a search and exposes the full list', async () => {
  await openApp('/');
  const globe = screen.getByTestId('pool-globe');
  const [pin, other] = globeScene(home('all'), WORLD_POOLS, 340).pins;
  for (const { x, y, pools } of [pin, other]) {
    await fireEvent(globe, 'responderGrant', { nativeEvent: { touches: [{ pageX: x, pageY: y }] } });
    await fireEvent(globe, 'responderRelease', { nativeEvent: { touches: [], locationX: x, locationY: y } });
    expect(screen.getByLabelText(pools[0].name + ' details')).toBeTruthy();
  }
  expect(screen.queryByLabelText(pin.pools[0].name + ' details')).toBeNull();
  const input = screen.getByLabelText('Find a pool');
  await fireEvent.changeText(input, 'Wai Kai');
  expect(screen.queryByText(/Selected on the globe/)).toBeNull();
  expect(screen.getByText('1 pool found')).toBeTruthy();
  expect(screen.getByLabelText('The LineUp at Wai Kai details')).toBeTruthy();
  await fireEvent.changeText(input, '');
  await fireEvent.press(screen.getByText('List'));
  expect(screen.getByText(WORLD_POOLS.length + ' pools found')).toBeTruthy();
  expect(screen.getByLabelText(WORLD_POOLS[WORLD_POOLS.length - 1].name + ' details')).toBeTruthy();
});
