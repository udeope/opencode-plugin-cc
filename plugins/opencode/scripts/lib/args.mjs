// Argument parsing for the companion CLI.
// Splits invocation strings, normalizes flags, and isolates positional text.

function shellSplit(input) {
  const tokens = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = pattern.exec(input)) !== null) {
    if (match[1] !== undefined) tokens.push(match[1]);
    else if (match[2] !== undefined) tokens.push(match[2]);
    else tokens.push(match[3]);
  }
  return tokens;
}

function parseInvocationArgs(argv) {
  if (argv.length === 1 && /\s/.test(argv[0])) {
    return shellSplit(argv[0]);
  }
  return argv;
}

// Flags are only recognised before the first positional token, or before an
// explicit `--`. Everything from there on is prompt text and is passed through
// untouched.
//
// Slash commands hand the whole invocation over as one string, so the task text
// is tokenized alongside the flags. Scanning the entire token list would let a
// task like "explain what the --write flag does" both silently escalate to the
// write agent and lose the word from the prompt the model receives.
function parseFlags(args) {
  const flags = {
    json: false,
    authCheck: false,
    background: false,
    write: false,
    readOnly: false,
    base: null,
    model: null,
    continueConversation: false,
    conversation: null,
    positional: [],
  };

  let i = 0;
  for (; i < args.length; i += 1) {
    const arg = args[i];

    if (arg === '--') {
      i += 1;
      break;
    }

    let recognised = true;
    switch (arg) {
      case '--json':
        flags.json = true;
        break;
      case '--auth-check':
        flags.authCheck = true;
        break;
      case '--background':
        flags.background = true;
        break;
      case '--write':
      case '-w':
        flags.write = true;
        break;
      case '--read-only':
      case '--readonly':
        flags.readOnly = true;
        break;
      case '--base':
        flags.base = args[i + 1] || null;
        i += 1;
        break;
      case '--model':
      case '-m':
        flags.model = args[i + 1] || null;
        i += 1;
        break;
      case '--continue':
        flags.continueConversation = true;
        break;
      // --session is opencode's native term; --conversation is kept as an alias.
      case '--session':
      case '--conversation':
        flags.conversation = args[i + 1] || null;
        i += 1;
        break;
      default:
        recognised = false;
    }

    if (!recognised) break;
  }

  flags.positional = args.slice(i);
  return flags;
}

export { parseFlags, parseInvocationArgs, shellSplit };
