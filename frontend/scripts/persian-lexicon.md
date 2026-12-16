# Persian proofreading lexicon

The app serves a derived lexicon from Hazm's `hazm/data/words.dat` and `hazm/data/verbs.dat`
at revision `a399c8293c5165544aaef76ead78bda9f4275888` in
`roshan-research/hazm`. The asset includes the entry, corpus count and a flag
for nouns or adjectives, and the verb stem pairs. Its MIT license is distributed alongside the asset.

To regenerate it from a checked-out copy of that revision, run:

```shell
node scripts/build-persian-lexicon.mjs path/to/hazm/data/words.dat path/to/hazm/data/verbs.dat path/to/LICENSE
```

The generated asset is served by the application itself. Proofreading does
not send book content to the dictionary provider.
