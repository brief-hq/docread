# Security

docread is alpha software and not meant for production. Only the newest version gets fixes.

Please report security problems privately: open the [Security tab](https://github.com/brief-hq/docread/security) of this
repository and choose "Report a vulnerability". Do not open a public issue.

If a file causes the problem, attach it only if you may share it, and remove personal data first.

Worth reporting: a file that crashes docread, makes it run for a very long time or use far more memory than the file
should need, or makes it return text that is not in the file.

Decryption in `docread/pdf/crypt.blood` only opens PDFs that need no password. It has not been audited, and nothing in
docread protects data.
