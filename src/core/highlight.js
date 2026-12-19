// Colours code in saved copies: comments, strings, keywords, numbers and
// function names. One small set of rules for all common languages. It won't be
// perfect for each of them, but it makes code easy to read without a library.
(() => {
  const KEYWORDS = new Set(
    (
      'and as async await begin break case catch class const continue def default del delete do elif else end enum ' +
      'except export extends false finally fn for foreach from func function global if implements import in include ' +
      'instanceof interface is lambda let match module namespace new nil none nonlocal not null or package pass private ' +
      'protected public raise return self static struct super switch then this throw throws true try type typeof ' +
      'undefined until use using var void while with yield bool boolean char double float int long string ' +
      'select insert update where group order by join left right inner outer on having limit values into create table'
    ).split(' ')
  );
  // Words that are only keywords in capitals (SQL), so a variable called
  // "table" or "values" stays plain.
  const CAPITALS_ONLY = new Set(
    'select insert update where group order by join left right inner outer on having limit values into create table'.split(' ')
  );

  const STRING = /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/;
  const NUMBER = /\b(?:0x[\da-f]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?)\b/;
  const WORD = /[a-z_$][\w$]*/;
  // "# note" starts a comment in Python or shell, "// note" in most others. In
  // Python "//" is a division, so only one of the two counts.
  const HASH_COMMENT = /(?<![^\s])#(?![\w-]*[;{]).*/;
  const SLASH_COMMENT = /\/\*[\s\S]*?\*\/|\/\/.*|<!--[\s\S]*?-->/;
  const USES_HASH = /^\s*(?:# |#!|#$|def |elif |from \S+ import |import [\w.]+(?: as \w+)?\s*$)/m;

  function tokenizer(text) {
    const comment = USES_HASH.test(text) ? HASH_COMMENT : SLASH_COMMENT;
    const parts = [`(?<comment>${comment.source})`, `(?<string>${STRING.source})`, `(?<number>${NUMBER.source})`, `(?<word>${WORD.source})`];
    return new RegExp(parts.join('|'), 'gi');
  }

  function kindOf(match, text) {
    const { comment, string, number, word } = match.groups;
    if (comment) return 'comment';
    if (string) return 'string';
    if (number) return 'number';
    const lower = word.toLowerCase();
    const isCapitals = word.length > 1 && word === word.toUpperCase();
    if (KEYWORDS.has(lower) && (isCapitals || !CAPITALS_ONLY.has(lower))) return 'keyword';
    return text[match.index + word.length] === '(' ? 'function' : null;
  }

  // Replaces the content of `element` with the same text, coloured.
  function apply(element, text) {
    const doc = element.ownerDocument;
    element.textContent = '';
    if (!/[(){}[\];=<>]/.test(text)) {
      element.textContent = text; // a diagram or plain text, not code
      return;
    }
    let done = 0;
    for (const match of text.matchAll(tokenizer(text))) {
      const kind = kindOf(match, text);
      if (!kind) continue;
      element.append(text.slice(done, match.index));
      const span = doc.createElement('span');
      span.className = `code-${kind}`;
      span.textContent = match[0];
      element.append(span);
      done = match.index + match[0].length;
    }
    element.append(text.slice(done));
  }

  ChatTags.highlight = { apply };
})();
