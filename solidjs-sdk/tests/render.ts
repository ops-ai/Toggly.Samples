import { render as mount } from '@solidjs/web';

const disposers: Array<() => void> = [];

export function render(component: Parameters<typeof mount>[0]) {
  const container = document.body.appendChild(document.createElement('div'));
  const dispose = mount(component, container);
  disposers.push(() => {
    dispose();
    container.remove();
  });
}

export function cleanup() {
  for (const dispose of disposers.splice(0)) dispose();
}
