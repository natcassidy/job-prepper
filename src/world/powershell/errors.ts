/**
 * Windows PowerShell 5.1's error layout, the version that comes with Windows 11 and Server 2025.
 * There are real ones, as printed, on this page:
 * https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/troubleshoot-dns-client-resolution-issues
 */
export function psError(error: {
  from: string; // the command that failed, or what was typed if there's no such command
  message: string;
  line: string;
  about: string; // 'ObjectNotFound: (foo:String) [], CommandNotFoundException'
  id: string;
}): string {
  return [
    `${error.from} : ${error.message}`,
    'At line:1 char:1',
    `+ ${error.line}`,
    `+ ${'~'.repeat(Math.max(1, error.line.length))}`,
    `    + CategoryInfo          : ${error.about}`,
    `    + FullyQualifiedErrorId : ${error.id}`,
  ].join('\n');
}

export function notRecognized(name: string, line: string): string {
  return psError({
    from: name,
    message: `The term '${name}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.`,
    line,
    about: `ObjectNotFound: (${name}:String) [], CommandNotFoundException`,
    id: 'CommandNotFoundException',
  });
}
