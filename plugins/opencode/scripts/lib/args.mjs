// Argument parsing for the companion CLI.
// Splits invocation strings, normalizes flags, and isolates positional text.

const WRITE_FLAGS = new Set(['--write', '-w']);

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

function parseFlags(args) {
  const flags = {
    json: false,
    authCheck: false,
    background: false,
    write: false,
    base: null,
    model: null,
    continueConversation: false,
    conversation: null,
    positional: [],
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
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
        flags.positional.push(arg);
    }
  }

  return flags;
}

export { WRITE_FLAGS, parseFlags, parseInvocationArgs, shellSplit };
