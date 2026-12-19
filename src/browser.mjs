import {evaluate,RULE_VERSION} from './engine/index.mjs';
import {R} from './engine/sources.mjs';
import * as profile from './engine/profile.mjs';
import * as pricing from './engine/pricing.mjs';
import * as selection from './engine/selection.mjs';
import * as questions from './engine/questions.mjs';
import {accessoryRecommendations} from './engine/accessories.mjs';
import {preflight} from './engine/preflight.mjs';
import {preflightPrompt,firstPairPrompt} from './preflight-prompt.mjs';
// Legacy test harness forwarding only. Production supplies the catalogue explicitly.
window.EyeRules={...profile,refs:R,pricing,selection,questions,preflight,preflightPrompt,firstPairPrompt,accessoryRecommendations,ruleVersion:RULE_VERSION,evaluate:(p,products)=>evaluate(p,products??window.__PRODUCTS__)};
