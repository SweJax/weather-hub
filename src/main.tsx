import { render } from 'preact';
import { App } from './app';
import { completeLoginIfReturning } from './api/netatmo';
import './styles.css';

async function start() {
  try {
    await completeLoginIfReturning();
  } catch (e) {
    alert((e as Error).message);
  }
  render(<App />, document.getElementById('app')!);
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
start();
