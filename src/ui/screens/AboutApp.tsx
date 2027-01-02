const SOURCE_URL = 'https://github.com/itaysarfaty/backgammon-trainer';

export function AboutApp() {
  return (
    <details className="setting">
      <summary>About this app</summary>
      <p>
        The computer is <a href="https://www.gnu.org/software/gnubg/">GNU Backgammon</a>, through the Go port in{' '}
        <a href="https://github.com/foochu/bgweb-api">bgweb-api</a>.
      </p>
      <p>
        Backgammon Trainer is free software under the GNU GPL, version 3 or later, and comes with no warranty.{' '}
        <a href={SOURCE_URL}>Source code and license</a>
      </p>
    </details>
  );
}
