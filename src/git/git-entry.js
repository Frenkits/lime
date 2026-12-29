// Pacchetto a parte, caricato solo quando si usa Git.
import {Buffer} from 'buffer';
import git from 'isomorphic-git';
import FS from '@isomorphic-git/lightning-fs';
import diff3 from 'diff3';
self.Buffer??=Buffer;
self.limeGit={git,FS,diff3};
