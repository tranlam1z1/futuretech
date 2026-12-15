import { describe, expect, test } from 'vitest';
import { sanitizeLessonHtml, youtubeId } from './content.js';

describe('lesson HTML', () => {
  test('keeps simple formatting', () => {
    const html =
      '<h2>Bài 1</h2><p><strong>Robot</strong> và <em>cảm biến</em></p><ul><li>a</li></ul>';
    expect(sanitizeLessonHtml(html)).toBe(html);
  });

  test.each([
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<p onclick="alert(1)">x</p>',
    '<a href="javascript:alert(1)">x</a>',
    '<a href="JaVaScRiPt&#58;alert(1)">x</a>',
    '<a href="data:text/html,<script>alert(1)</script>">x</a>',
    '<iframe src="https://evil.example"></iframe>',
    '<svg><script>alert(1)</script></svg>',
    '<p style="background:url(https://evil.example)">x</p>',
    '<math><mi//xlink:href="data:x">x</math>',
  ])('removes active content from %s', (attack) => {
    expect(sanitizeLessonHtml(attack)).not.toMatch(
      /script|onerror|onclick|javascript|data:|iframe|svg|style|evil|xlink/i,
    );
  });

  test('opens links safely', () => {
    expect(sanitizeLessonHtml('<a href="https://scratch.mit.edu">S</a>')).toBe(
      '<a href="https://scratch.mit.edu" target="_blank" rel="noopener noreferrer">S</a>',
    );
  });
});

describe('YouTube links', () => {
  test.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://m.youtube.com/shorts/dQw4w9WgXcQ',
  ])('reads the video id from %s', (url) => {
    expect(youtubeId(url)).toBe('dQw4w9WgXcQ');
  });

  test.each([
    'https://evil.example/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
    'http://youtu.be/dQw4w9WgXcQ',
    'https://youtu.be/short',
    'not a url',
  ])('refuses %s', (url) => {
    expect(youtubeId(url)).toBeNull();
  });
});
