import type { Element } from 'solid-js';
import { HydrationScript } from '@solidjs/web';

export default function Document(props: { children?: Element }) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>Toggly SolidStart workshop</title>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
