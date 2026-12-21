import { createRouter } from '@solidjs/router';
import { Loading } from 'solid-js';
import Home from './routes/index';
import About from './routes/about';

const Router = createRouter({
  routes: [
    { path: '/', component: Home },
    { path: '/about', component: About },
  ],
});

export default function App() {
  return (
    <Router>
      {(props) => <Loading fallback={<p>Loading route</p>}>{props.children}</Loading>}
    </Router>
  );
}
