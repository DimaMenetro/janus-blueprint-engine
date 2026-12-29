import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { getDocumentProxy } from 'npm:unpdf@1.6.0';
import { unzipSync, strFromU8 } from 'npm:fflate@0.8.2';
import { internalError } from '../../shared/errorResponse.ts';
import { wordToText, htmlToText, pdfToText } from '../../shared/documentText.ts';

// Reads one attached document as text that keeps its structure (shared/documentText.ts). No model is called, nothing is
// stored and nothing leaves the request: the file comes in, its text goes back, and the app stores that text with the run.
// Formats the browser reads by itself (Markdown, plain text, JSON, CSV) never come here.
const MAX_BYTES = 12000000;
const PARTS_READ = ['word/document.xml', 'word/styles.xml', 'word/footnotes.xml'];
const cannot = (error) => Response.json({ error }, { status: 422 });

async function pdf(bytes) {
  const file = await getDocumentProxy(bytes);
  const pages = [];
  for (let n = 1; n <= file.numPages; n += 1) {
    const page = await file.getPage(n);
    const { items } = await page.getTextContent();
    pages.push(items.filter((i) => typeof i.str === 'string').map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], width: i.width, size: Math.hypot(i.transform[2], i.transform[3]) || i.height || 0, eol: !!i.hasEOL })));
    page.cleanup();
  }
  return { ...pdfToText(pages), pages: file.numPages };
}

function word(bytes) {
  const files = unzipSync(bytes, { filter: (f) => PARTS_READ.includes(f.name) && f.originalSize < 100000000 });
  const text = (name) => (files[name] ? strFromU8(files[name]) : '');
  return files[PARTS_READ[0]] ? { text: wordToText(...PARTS_READ.map(text)) } : null;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Janus execution is limited to operators' }, { status: 403 });
    const { data } = (await req.json().catch(() => null)) || {};
    if (typeof data !== 'string' || !data) return Response.json({ error: 'data is the file, as base64' }, { status: 400 });
    if (data.length * 0.75 > MAX_BYTES) return Response.json({ error: `The file is larger than ${MAX_BYTES / 1000000} MB` }, { status: 413 });
    let bytes;
    try { bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)); } catch (_e) { return Response.json({ error: 'data is not base64' }, { status: 400 }); }

    // What the file is, from its first bytes: a name can say anything.
    const head = strFromU8(bytes.slice(0, 1024), true);
    if (head.includes('%PDF-')) {
      let read;
      try { read = await pdf(bytes); } catch (e) {
        return cannot(/password/i.test(String(e?.name) + String(e?.message)) ? 'This PDF is protected with a password. Save a copy without it and attach that.' : 'This PDF could not be read. It may be damaged.');
      }
      if (!read.text.replace(/\[p\. \d+\]/g, '').trim()) return cannot('This PDF holds no text, only images of it. Attach a version with real text.');
      return Response.json({ method: 'pdf', text: read.text, pages: read.pages, notes: [
        ...(read.empty ? [`${read.empty} of ${read.pages} pages hold no text`] : []), ...(read.left_out ? ['Running heads and page numbers were left out'] : []), 'Images are not read'] });
    }
    if (head.startsWith('PK')) {
      let read = null;
      try { read = word(bytes); } catch (_e) { return cannot('This file could not be opened. It may be damaged.'); }
      if (!read) return cannot('This is not a Word document (.docx). Export it as Word, PDF, Markdown or plain text.');
      return read.text ? Response.json({ method: 'word', text: read.text, notes: ['Images are not read'] }) : cannot('This Word document holds no text.');
    }
    if (/<(!doctype html|html|head|body)\b/i.test(head)) {
      const text = htmlToText(new TextDecoder().decode(bytes));
      return text ? Response.json({ method: 'html', text, notes: [] }) : cannot('This page holds no text.');
    }
    return cannot('This kind of file cannot be read. Attach Word (.docx), PDF, HTML, Markdown or plain text.');
  } catch (error) {
    return internalError('readJanusDocument', error);
  }
}