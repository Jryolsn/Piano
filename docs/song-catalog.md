# Song catalogue sources

The melodies in `src/song/familiar.ts` are public-domain works in the project's own simple arrangements (MIT).

The MIDI files in `public/songs/` are unmodified files from the [Mutopia Project](https://www.mutopiaproject.org/),
downloaded 2026-12-26. The compositions are in the public domain. The licence below is the one the
typesetter chose for the file.

To add a song: use only public-domain or CC BY files, save the MIDI file as `public/songs/<id>.mid`, add it to
`src/song/catalog-songs.ts` (the tests check the file and its length) and add a row here.

MIDI files don't say when a piece opens with a pickup. If the bar lines are off, set `barStarts`: look for `\partial`
(the pickup) in the LilyPond source, and for bars that are shortened later in the piece, such as at a repeat.

| File | Title | Source | Licence |
|---|---|---|---|
| `minuet-a-minor` | Menuett i a-moll | https://www.mutopiaproject.org/ftp/BachJS/BWVAnh120/BWV-120/ | Public domain |
| `minuet-c-minor` | Menuett i c-moll | https://www.mutopiaproject.org/ftp/BachJS/BWVAnh121/BWV-121/ | Public domain |
| `minuet-b-flat` | Menuett i B-dur | https://www.mutopiaproject.org/ftp/BachJS/BWVAnh118/BWV-118/ | Public domain |
| `march-e-flat` | Marsch i Ess-dur | https://www.mutopiaproject.org/ftp/BachJS/BWVAnh127/BWV-127/ | Public domain |
| `handel-minuet` | Menuett | https://www.mutopiaproject.org/ftp/HandelGF/Aylesford/12-menuet/ | Public domain |
| `old-french-song` | Gammal fransk visa | https://www.mutopiaproject.org/ftp/TchaikovskyPI/O39/16OldFrenchSong/ | Public domain |
| `morning-prayer` | Morgonbön | https://www.mutopiaproject.org/ftp/TchaikovskyPI/O39/01MorningPrayer/ | Public domain |
| `siciliano` | Siciliano | https://www.mutopiaproject.org/ftp/MuellerAE/muller-siciliano/ | Public domain |
| `pleyel-rondo` | Rondo | https://www.mutopiaproject.org/ftp/PleyelIJ/pleyel-menuett/ | Public domain |
| `la-candeur` | La Candeur | https://www.mutopiaproject.org/ftp/BurgmullerJFF/O100/25EF-01/ | Public domain |
| `innocence` | Innocence | https://www.mutopiaproject.org/ftp/BurgmullerJFF/O100/25EF-05/ | Public domain |
| `swedish-dance-1-14` | Polska från Västergötland | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.1.14/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-3-5` | Polska från Småland | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.3.5/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-3-13` | Polska från Lappland | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.3.13/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-3-19` | Polska från Värmland | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.3.19/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-1-6` | Polska från Närke | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.1.6/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-3-12` | Polska från Hälsingland | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.3.12/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-3-4` | Polska från Norrbotten | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.3.4/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-3-8` | Gånglåt från Dalarna | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.3.8/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-1-13` | Polska från Södermanland | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.1.13/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-3-2` | Polska från Uppland | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.3.2/ | CC BY 2.5, Erik Sjölund |
| `swedish-dance-1-31` | Polska från Östergötland | https://www.mutopiaproject.org/ftp/Traditional/traditioner_af_swenska_folk_dansar.1.31/ | CC BY 2.5, Erik Sjölund |
| `prelude-c-major` | Preludium i C-dur | https://www.mutopiaproject.org/ftp/BachJS/BWV846/wtk1-prelude1/ | Public domain |
| `fur-elise` | Für Elise | https://www.mutopiaproject.org/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/ | Public domain |
| `sonata-49-2-1` | Sonat nr 20, sats 1 | https://www.mutopiaproject.org/ftp/BeethovenLv/O49/LVB_Sonate_49no2_1/ | Public domain |
| `sonata-49-2-2` | Sonat nr 20, sats 2 | https://www.mutopiaproject.org/ftp/BeethovenLv/O49/LVB_Sonate_49no2_2/ | Public domain |
| `gymnopedie-1` | Gymnopédie nr 1 | https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_1/ | Public domain |
| `gymnopedie-2` | Gymnopédie nr 2 | https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_2/ | Public domain |
| `gymnopedie-3` | Gymnopédie nr 3 | https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_3/ | Public domain |
| `arabesque-burgmuller` | Arabesque | https://www.mutopiaproject.org/ftp/BurgmullerJFF/O100/25EF-02/ | Public domain |
| `la-pastorale` | La Pastorale | https://www.mutopiaproject.org/ftp/BurgmullerJFF/O100/25EF-03/ | Public domain |
| `la-styrienne` | La Styrienne | https://www.mutopiaproject.org/ftp/BurgmullerJFF/O100/25EF-14/ | Public domain |
| `ballade-burgmuller` | Ballade | https://www.mutopiaproject.org/ftp/BurgmullerJFF/O100/25EF-15/ | Public domain |
| `clementi-sonatina-1` | Sonatin i C-dur, sats 1 | https://www.mutopiaproject.org/ftp/ClementiM/O36/sonatina-1/ | Public domain |
| `clementi-sonatina-2` | Sonatin i C-dur, sats 2 | https://www.mutopiaproject.org/ftp/ClementiM/O36/sonatina-1/ | Public domain |
| `clementi-sonatina-3` | Sonatin i C-dur, sats 3 | https://www.mutopiaproject.org/ftp/ClementiM/O36/sonatina-1/ | Public domain |
| `kuhlau-sonatina-1` | Sonatin, sats 1 | https://www.mutopiaproject.org/ftp/KuhlauF/O20/sonatine-1-allegro/ | Public domain |
| `kuhlau-sonatina-2` | Sonatin, sats 2 | https://www.mutopiaproject.org/ftp/KuhlauF/O20/sonatine-1-andante/ | Public domain |
| `foreign-lands` | Från främmande länder | https://www.mutopiaproject.org/ftp/SchumannR/O15/SchumannOp15No01/ | Public domain |
| `pleading-child` | Det bedjande barnet | https://www.mutopiaproject.org/ftp/SchumannR/O15/SchumannOp15No04/ | CC BY 3.0, Ying-Chun Liu |
| `wooden-soldiers` | Träsoldaternas marsch | https://www.mutopiaproject.org/ftp/TchaikovskyPI/O39/05MarchOfTheWoodenSoldiers/ | Public domain |
| `prelude-e-minor` | Preludium i e-moll | https://www.mutopiaproject.org/ftp/ChopinFF/O28/Chop-28-4/ | Public domain |
| `prelude-b-minor` | Preludium i h-moll | https://www.mutopiaproject.org/ftp/ChopinFF/O28/Chop-28-6/ | Public domain |
| `prelude-a-major` | Preludium i A-dur | https://www.mutopiaproject.org/ftp/ChopinFF/O28/Chop-28-7/ | Public domain |
| `prelude-c-minor` | Preludium i c-moll | https://www.mutopiaproject.org/ftp/ChopinFF/O28/Chop-28-20/ | Public domain |
| `mozart-theme` | Tema ur Sonat i A-dur | https://www.mutopiaproject.org/ftp/MozartWA/KV331/KV331_1_1_tema/ | Public domain |
| `haydn-minuet` | Menuett och trio | https://www.mutopiaproject.org/ftp/HaydnFJ/HOB-XVI-27/hob-xvi-27-ii-menuet-trio/ | Public domain |
| `wanhal-rondo` | Rondo | https://www.mutopiaproject.org/ftp/WanhalJ/O42/wanhal-rondo/ | Public domain |
| `tambourin` | Tambourin | https://www.mutopiaproject.org/ftp/RameauJP/tambourin/ | Public domain |
| `ases-death` | Åses död | https://www.mutopiaproject.org/ftp/GriegE/O46/02-lamortdase/ | Public domain |
| `promenade` | Promenad ur Tavlor på en utställning | https://www.mutopiaproject.org/ftp/MussorgskyM/pictures-at-an-exhibition/ | Public domain |
| `invention-4` | Invention nr 4 | https://www.mutopiaproject.org/ftp/BachJS/BWV775/bach-invention-04/ | Public domain |
| `invention-8` | Invention nr 8 | https://www.mutopiaproject.org/ftp/BachJS/BWV779/bach-invention-08/ | Public domain |
| `prelude-c-minor-bach` | Preludium i c-moll | https://www.mutopiaproject.org/ftp/BachJS/BWV847/bwv847a/ | Public domain |
| `pathetique-2` | Pathétique, sats 2 | https://www.mutopiaproject.org/ftp/BeethovenLv/O13/pathetique-2/ | Public domain |
| `fifth-symphony` | Ödessymfonin | https://www.mutopiaproject.org/ftp/BeethovenLv/O67/beethoven_fifth_op67/ | Public domain |
| `turkish-march` | Rondo alla turca | https://www.mutopiaproject.org/ftp/MozartWA/KV331/KV331_3_RondoAllaTurca/ | Public domain |
| `fantasia-d-minor` | Fantasi i d-moll | https://www.mutopiaproject.org/ftp/MozartWA/KV397/Fantasia/ | Public domain |
| `traumerei` | Träumerei | https://www.mutopiaproject.org/ftp/SchumannR/O15/SchumannOp15No07/ | Public domain |
| `raindrop` | Regndroppspreludiet | https://www.mutopiaproject.org/ftp/ChopinFF/O28/Chop-28-15/ | Public domain |
| `minute-waltz` | Minutvalsen | https://www.mutopiaproject.org/ftp/ChopinFF/O64/chopin_valse_op64_no1/ | Public domain |
| `waltz-b-minor` | Vals i h-moll | https://www.mutopiaproject.org/ftp/ChopinFF/O69/w10-h-moll-cfi/ | Public domain |
| `fantaisie-impromptu` | Fantaisie-Impromptu | https://www.mutopiaproject.org/ftp/ChopinFF/O66/chopin_fantaisie-impromptu/ | Public domain |
| `clair-de-lune` | Clair de lune | https://www.mutopiaproject.org/ftp/DebussyC/L75/debussy_Ste_Bergamesq_Clair/ | Public domain |
| `arabesque-debussy` | Arabesque nr 1 | https://www.mutopiaproject.org/ftp/DebussyC/L66/debussy_Arabesque_1/ | Public domain |
| `brahms-waltz` | Vals i Ass-dur | https://www.mutopiaproject.org/ftp/BrahmsJ/O39/waltz-op39-15/ | Public domain |
| `brahms-intermezzo` | Intermezzo i A-dur | https://www.mutopiaproject.org/ftp/BrahmsJ/O118/intermezzo/ | Public domain |
| `consolation-3` | Consolation nr 3 | https://www.mutopiaproject.org/ftp/LisztF/S.172/liszt-consolation-no3/ | CC BY 3.0, Ryan Prince |
| `gondola-song` | Venetiansk gondolsång | https://www.mutopiaproject.org/ftp/Mendelssohn-BartholdyF/O19/Lieder-ohne-Worte-Venetianisches-Gondellied-Op19-No6/ | CC BY 3.0, Ryan Prince |
| `moment-musical-3` | Moment musical nr 3 | https://www.mutopiaproject.org/ftp/SchubertF/D780/MomentsNo3/ | Public domain |
| `march-of-trolls` | Trolltåg | https://www.mutopiaproject.org/ftp/GriegE/O54/Troldtog/ | Public domain |
| `wedding-day` | Bröllopsdag på Troldhaugen | https://www.mutopiaproject.org/ftp/GriegE/O65/troldhaugen/ | Public domain |
| `january` | Januari ur Årstiderna | https://www.mutopiaproject.org/ftp/TchaikovskyPI/O37/Tschaikowsky-op37.1/ | Public domain |
| `the-savages` | Les Sauvages | https://www.mutopiaproject.org/ftp/RameauJP/sauvages/ | Public domain |
| `brindisi` | Brindisi ur La Traviata | https://www.mutopiaproject.org/ftp/VerdiG/Traviata_02/ | Public domain |
| `great-gate` | Den stora porten i Kiev | https://www.mutopiaproject.org/ftp/MussorgskyM/pictures-at-an-exhibition/ | Public domain |
| `entertainer` | The Entertainer | https://www.mutopiaproject.org/ftp/JoplinS/entertainer/ | Public domain |
| `maple-leaf-rag` | Maple Leaf Rag | https://www.mutopiaproject.org/ftp/JoplinS/maple/ | Public domain |
| `easy-winners` | The Easy Winners | https://www.mutopiaproject.org/ftp/JoplinS/winners/ | Public domain |
| `solace` | Solace | https://www.mutopiaproject.org/ftp/JoplinS/solace/ | Public domain |
| `stars-and-stripes` | The Stars and Stripes Forever | https://www.mutopiaproject.org/ftp/SousaJP/TheStarsAndStripesForever/ | Public domain |
