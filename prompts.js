/*
  PROMPT_DATA: every prompt and constraint the app can draw.

  Shape
  - decks:    groups of prompts. Each prompt has:
                id      short kebab-case name, unique across ALL decks
                kind    "question"    an open abstract question
                        "position"    a claim to defend or attack
                        "scenario"    a thought experiment / what-if
                        "observation" a concrete everyday thing that must climb to a big idea
                text    the prompt itself
                deeper  one sharper follow-up, shown only when you ask to go deeper
  - forms:    the SHAPE of the piece. One is drawn per sitting.
  - lenses:   the ANGLE of thinking. One is drawn per sitting.
                onlyFor (optional) the prompt kinds this constraint suits. Leave it out = suits all kinds.
                notWith (optional) ids of constraints it clashes with. Must be listed on BOTH sides.
  - sittings: how long you write.

  Rules
  - Never change or reuse an id. Saved history points at ids.
  - Add new prompts at the END of a deck.
  - If you add a notWith, add the matching notWith on the other constraint too.
*/
const PROMPT_DATA = {
  version: 1,

  decks: [
    { id: "definitions", name: "Definitions", blurb: "words we use without agreeing on",
      prompts: [
        { id: "bad-friend", kind: "question", text: "What is a bad friend?",
          deeper: "Can someone be a bad friend to you and a good friend to everyone else?" },
        { id: "taste", kind: "question", text: "What is taste, and can it be wrong?",
          deeper: "If your taste changed completely in ten years, which version of you was right?" },
        { id: "habit-personality", kind: "question", text: "When does a habit become a personality?",
          deeper: "Is there anything about you that isn't, underneath, a habit?" },
        { id: "home", kind: "question", text: "What counts as home?",
          deeper: "Can you be homesick for a place you never lived?" },
        { id: "waste-time", kind: "question", text: "What does it mean to waste time?",
          deeper: "Wasted for whom: you now, you later, or someone watching?" },
        { id: "cool", kind: "question", text: "What makes something cool, and who decides?",
          deeper: "Can anything stay cool once everyone agrees that it is?" },
        { id: "city-end", kind: "question", text: "Where does a city end?",
          deeper: "Is a city a place, or the people who happen to be in it right now?" },
        { id: "good-at-job", kind: "question", text: "What does it actually mean to be good at your job?",
          deeper: "Could you be excellent at your job and still be making the world slightly worse?" },
        { id: "fair-price", kind: "question", text: "What makes a price fair?",
          deeper: "Is a price unfair if both people happily agreed to it?" },
        { id: "adult", kind: "question", text: "What makes someone an adult?",
          deeper: "Is there a single moment after which you can't go back to not being one?" },
        { id: "original", kind: "question", text: "What does it mean for an idea to be original?",
          deeper: "If you thought of it yourself but someone else thought of it first, is yours still original?" },
        { id: "rest", kind: "question", text: "What is rest?",
          deeper: "Is scrolling rest? If not, what exactly is it missing?" }
      ] },

    { id: "distinctions", name: "Distinctions", blurb: "two things we treat as one",
      prompts: [
        { id: "alone-lonely", kind: "question", text: "What is the difference between being alone and being lonely?",
          deeper: "Can you be lonely in a room full of people who like you? What exactly is missing?" },
        { id: "honest-unkind", kind: "question", text: "Where does honesty end and unkindness begin?",
          deeper: "Is a true thing said at the wrong moment still honest?" },
        { id: "confidence-delusion", kind: "question", text: "What separates confidence from delusion?",
          deeper: "Do we only decide which one it was after we see how things turned out?" },
        { id: "hobby-practice", kind: "question", text: "What is the difference between a hobby and a practice?",
          deeper: "Does it become a practice the day you'd keep doing it even when you stopped enjoying it?" },
        { id: "privacy-secrecy", kind: "question", text: "What is the difference between privacy and secrecy?",
          deeper: "Does the difference depend on what is hidden, or on who it is hidden from?" },
        { id: "influence-manipulation", kind: "question", text: "Where does influence end and manipulation begin?",
          deeper: "Is persuasion still manipulation if the thing you're selling is genuinely good?" },
        { id: "compromise-giving-in", kind: "question", text: "What is the difference between compromising and giving in?",
          deeper: "Can you tell which one you're doing while you're doing it, or only years later?" },
        { id: "patience-avoidance", kind: "question", text: "When is patience just avoidance with better manners?",
          deeper: "What would you have to see to know you had waited too long?" },
        { id: "curiosity-nosiness", kind: "question", text: "What separates curiosity from nosiness?",
          deeper: "Is it the question, the person asking, or what they do with the answer?" },
        { id: "tradition-habit", kind: "question", text: "What is the difference between a tradition and a habit nobody questioned?",
          deeper: "Does a tradition need to be explained to survive, or does explaining it kill it?" },
        { id: "inspired-copied", kind: "question", text: "Where is the line between being inspired and copying?",
          deeper: "If nobody could ever tell, would the line still exist?" },
        { id: "opinion-advice", kind: "question", text: "What turns an opinion into advice?",
          deeper: "Is unasked-for advice ever really for the other person?" }
      ] },

    { id: "defenses", name: "Defenses", blurb: "argue the unpopular side",
      prompts: [
        { id: "defend-late", kind: "position", text: "Defend being late.",
          deeper: "Is lateness theft of someone's time, or a disagreement about what time is for?" },
        { id: "defend-small-talk", kind: "position", text: "Defend small talk.",
          deeper: "What would we lose if every conversation had to matter?" },
        { id: "defend-quitting", kind: "position", text: "Defend quitting something you were good at.",
          deeper: "Is being good at something a reason to keep doing it, or just the reason it's hard to stop?" },
        { id: "defend-no-opinion", kind: "position", text: "Defend not having an opinion.",
          deeper: "Is 'I don't know enough yet' a position, or a dodge?" },
        { id: "defend-nostalgia", kind: "position", text: "Defend nostalgia against people who call it lazy.",
          deeper: "Does it matter if the past you miss never actually happened that way?" },
        { id: "defend-badly", kind: "position", text: "Defend doing something badly on purpose.",
          deeper: "What can you learn about a thing by doing it badly that you'd never learn doing it well?" },
        { id: "defend-remake", kind: "position", text: "Defend the sequel, the remake, and the cover version.",
          deeper: "If the copy turns out better, what is the original still owed?" },
        { id: "defend-privacy", kind: "position", text: "Defend privacy to someone who says they have nothing to hide.",
          deeper: "Does anyone have nothing to hide, or just nothing they've been asked about yet?" },
        { id: "defend-boredom", kind: "position", text: "Defend boredom to a child.",
          deeper: "What does boredom make possible that nothing else can?" },
        { id: "defend-impractical", kind: "position", text: "Defend spending money on something impractical.",
          deeper: "Where is the line between impractical and wasteful, and who gets to draw it?" },
        { id: "defend-changing-mind", kind: "position", text: "Defend changing your mind often.",
          deeper: "At what point does an open mind stop being a mind at all?" },
        { id: "defend-unfinished", kind: "position", text: "Defend leaving things unfinished.",
          deeper: "Is an abandoned project a failure, or a question you finished asking?" }
      ] },

    { id: "thought-experiments", name: "Thought experiments", blurb: "pull one thread and follow it",
      prompts: [
        { id: "no-anonymity", kind: "scenario", text: "What if nobody could ever be anonymous?",
          deeper: "Who would lose the most: the cruel, the shy, or the honest?" },
        { id: "publish-everything", kind: "scenario", text: "What if everything you wrote had to be published?",
          deeper: "Would you write less, or stop caring who reads it?" },
        { id: "compliments-cost", kind: "scenario", text: "What if compliments cost money?",
          deeper: "Would they mean more, or would we start suspecting every one of them?" },
        { id: "binding-apologies", kind: "scenario", text: "What if apologies were legally binding?",
          deeper: "What would an apology have to promise, and what does that reveal about the ones we give now?" },
        { id: "ten-memories", kind: "scenario", text: "What if you could keep only ten memories?",
          deeper: "Would you keep the happiest ones, or the ones that explain you?" },
        { id: "hear-strangers", kind: "scenario", text: "What if you could hear exactly how strangers describe you?",
          deeper: "Would you change, or decide they're wrong? Which is the healthier answer?" },
        { id: "habits-at-18", kind: "scenario", text: "What if you had to choose your habits once, at 18, forever?",
          deeper: "What would an 18-year-old get right that you would get wrong today?" },
        { id: "one-true-question", kind: "scenario", text: "What if everyone you met could ask you one question you had to answer truthfully?",
          deeper: "Which question would people ask most, and what does that say about us?" },
        { id: "forget-daily", kind: "scenario", text: "What if you forgot every conversation after a day, but everyone else remembered?",
          deeper: "Would you still be the same person to them? To yourself?" },
        { id: "no-drawers", kind: "scenario", text: "What if everything you owned had to stay visible: no drawers, no closets?",
          deeper: "What do we hide from guests that we also hide from ourselves?" },
        { id: "rewind-once", kind: "scenario", text: "What if you could rewind one conversation a day?",
          deeper: "Would you use it to be kinder, or to win?" },
        { id: "visible-attention", kind: "scenario", text: "What if everyone could see exactly how much attention you were paying them?",
          deeper: "Would we pay more attention, or just get better at faking it?" }
      ] },

    { id: "suspicions", name: "Suspicions", blurb: "claims you can't prove: test one",
      prompts: [
        { id: "advice-autobiography", kind: "position", text: "Most advice is autobiography.",
          deeper: "If that's true, can advice ever be useful to the person receiving it?" },
        { id: "be-yourself", kind: "position", text: "'Be yourself' is bad advice.",
          deeper: "Which self: the one on a good day, or the one you'd rather nobody met?" },
        { id: "shared-pretending", kind: "position", text: "Some things are enjoyed mostly because everyone agrees to pretend.",
          deeper: "Is shared pretending a kind of lie, or a kind of glue?" },
        { id: "absurd-in-thirty", kind: "position", text: "Something we all do today will look absurd in thirty years, and we already suspect what it is.",
          deeper: "If we can already see it, why don't we stop?" },
        { id: "how-are-you", kind: "position", text: "'How are you?' is never really asking how you are.",
          deeper: "If it's asking something else, what is the honest answer to the real question?" },
        { id: "ambition-fear", kind: "position", text: "Ambition is mostly fear in a nicer coat.",
          deeper: "Take away the fear. What's left of the ambition?" },
        { id: "rules-unchecked", kind: "position", text: "Most rules at work exist because nobody went back and checked.",
          deeper: "What does re-checking everything cost, and who pays for it?" },
        { id: "success-smaller", kind: "position", text: "Success will feel smaller than you expect.",
          deeper: "If you knew that for certain, would you still want it? Why?" },
        { id: "convenience-cost", kind: "position", text: "Something we gave up for convenience was worth more than we knew.",
          deeper: "Now argue the other way: why was it right to let it go?" },
        { id: "want-witness", kind: "position", text: "Most people don't want advice. They want a witness.",
          deeper: "What's the difference between being heard and being helped, and which do you usually offer?" },
        { id: "busy-deciding", kind: "position", text: "Being busy is a way of not deciding.",
          deeper: "What decision would an empty afternoon force on you?" },
        { id: "personality-company", kind: "position", text: "Your personality is mostly the people you spend time with.",
          deeper: "If that's true, who are you when you're alone?" }
      ] },

    { id: "ordinary-things", name: "Ordinary things", blurb: "start with something small, end somewhere big",
      prompts: [
        { id: "receipt", kind: "observation", text: "What does a receipt prove?",
          deeper: "Why do we keep proof of things nobody will ever question?" },
        { id: "waiting-room", kind: "observation", text: "What is a waiting room for?",
          deeper: "Is waiting with strangers different from waiting alone? What do we owe each other in there?" },
        { id: "leftovers", kind: "observation", text: "Are leftovers the same meal?",
          deeper: "Is anything the same the second time: a meal, a song, a city, a person?" },
        { id: "old-keys", kind: "observation", text: "Why do we keep keys to doors we no longer open?",
          deeper: "What is a key once the lock is gone: a tool, or a record?" },
        { id: "sunday-hour", kind: "observation", text: "Why does the last hour of Sunday feel different from every other hour?",
          deeper: "If the feeling is about Monday, why does it arrive before Monday does?" },
        { id: "old-tshirt", kind: "observation", text: "Why can't you throw away a t-shirt you never wear?",
          deeper: "What does an object hold that a photo of it can't?" },
        { id: "do-not-disturb", kind: "observation", text: "What does a 'Do not disturb' sign actually ask for?",
          deeper: "Is privacy something you have, or something other people agree to give you?" },
        { id: "haircut", kind: "observation", text: "When is a haircut a decision and not just maintenance?",
          deeper: "Which other routine choices are secretly statements?" },
        { id: "your-chair", kind: "observation", text: "What makes a chair yours?",
          deeper: "How long before a place you sit becomes a place you belong?" },
        { id: "morning-phone", kind: "observation", text: "Why is the first thing most people touch in the morning a phone?",
          deeper: "What is the phone promising at 7 a.m. that it never quite delivers?" },
        { id: "playlist-gift", kind: "observation", text: "What does a playlist made for someone else say about the person who made it?",
          deeper: "Is a playlist a gift, or a portrait of the giver?" },
        { id: "no-worries", kind: "observation", text: "Why do we say 'no worries' when we have some?",
          deeper: "Which small polite lies hold a day together, and which quietly cost something?" }
      ] },

    { id: "small-ethics", name: "Small ethics", blurb: "everyday moral puzzles with no referee",
      prompts: [
        { id: "honest-opinion", kind: "question", text: "Do you owe your honest opinion to a friend who asks for it?",
          deeper: "What if you're sure they're asking to be reassured, not informed?" },
        { id: "recline-seat", kind: "question", text: "Is it rude to recline your seat on a plane?",
          deeper: "Who owns the space between two seats, and how would you settle it without talking?" },
        { id: "happier-not-knowing", kind: "question", text: "Should you tell a friend something true they'd be happier not knowing?",
          deeper: "When you stay quiet, who are you actually protecting?" },
        { id: "leave-out", kind: "question", text: "Is it lying to leave out the part that makes you look bad?",
          deeper: "Every story is a selection. When does editing become deceiving?" },
        { id: "regifting", kind: "question", text: "Is regifting an insult to the person who gave it?",
          deeper: "Once a gift is given, whose is it?" },
        { id: "polite-laugh", kind: "question", text: "Is it okay to laugh at a joke you dislike to keep the peace?",
          deeper: "What does that laugh cost, and who pays for it?" },
        { id: "stranger-attention", kind: "question", text: "Do you owe a stranger your attention when they start a conversation?",
          deeper: "Does it change if they're lonely, and how would you even know?" },
        { id: "improved-idea", kind: "question", text: "Is it fair to take credit for an idea you improved?",
          deeper: "How much do you have to change something before it becomes yours?" },
        { id: "undercharged", kind: "scenario", text: "A cashier undercharges you by a few dollars and you notice after you leave. What now?",
          deeper: "Does the size of the mistake change the ethics, or only the effort you're willing to spend?" },
        { id: "help-authorship", kind: "question", text: "When does help become someone else doing the work: a spellchecker, an editor, an AI?",
          deeper: "If the idea is yours but the sentences aren't, what did you write?" },
        { id: "old-promise", kind: "question", text: "Do you owe anything to the version of you who made a promise you no longer believe in?",
          deeper: "Is keeping that promise loyalty, or stubbornness?" },
        { id: "ghosting", kind: "scenario", text: "You've been on one date and don't want a second. Is saying nothing a fair answer?",
          deeper: "Is silence a message? Is it kinder or crueler than one honest sentence?" }
      ] },

    { id: "social", name: "Social media and culture", blurb: "how we perform, watch and belong online",
      prompts: [
        { id: "follower", kind: "question", text: "What is a follower?",
          deeper: "Is someone who sees every post but never likes one a follower, or a witness?" },
        { id: "posting-keeps", kind: "question", text: "Is posting a moment a way of keeping it or giving it away?",
          deeper: "Do you remember the trips you posted better or worse than the ones you didn't?" },
        { id: "group-chat-real", kind: "position", text: "Defend the group chat as the real social network.",
          deeper: "What gets said in the group chat that would never survive the feed, and why?" },
        { id: "cringe", kind: "question", text: "What makes something cringe, and why does it change so fast?",
          deeper: "Is cringe just sincerity seen from too close?" },
        { id: "clout", kind: "position", text: "Clout is a currency. What does it buy, and what does it cost?",
          deeper: "Can you spend clout without losing it?" },
        { id: "posts-book", kind: "scenario", text: "What if every post you'd ever made were printed in one book with your name on the cover?",
          deeper: "Which version of you would you want to write the foreword?" },
        { id: "chronically-online", kind: "question", text: "Is being chronically online a personality, a job, or a place?",
          deeper: "If it's a place, who lives there and who's only visiting?" },
        { id: "left-on-read", kind: "question", text: "What does leaving someone on read actually say?",
          deeper: "Who decided that a reply has a deadline?" },
        { id: "parasocial", kind: "question", text: "Is a one-sided bond with a creator any less real than a friendship?",
          deeper: "What, if anything, does the creator owe you back?" },
        { id: "lurker", kind: "position", text: "Defend the person who posts nothing and watches everything.",
          deeper: "Is lurking privacy, or just a quieter kind of performance?" },
        { id: "why-this-post", kind: "scenario", text: "What if every post came with a label saying exactly why the algorithm showed it to you?",
          deeper: "Would you change what you watch, or only how you feel about watching it?" },
        { id: "next-gen-ruined", kind: "question", text: "Every generation says the next one is ruined by its technology. Is this time different?",
          deeper: "What would count as evidence either way, and who gets to collect it?" }
      ] }
  ],

  forms: [
    { id: "no-first-person", text: "No first person. Not once.",
      onlyFor: ["question", "position", "scenario"], notWith: ["one-memory"] },
    { id: "second-person", text: "Second person throughout. Talk to one specific reader." },
    { id: "scene-first", text: "Open with a scene. Hold your point until the final third.",
      notWith: ["define-terms", "concede-first", "change-mind"] },
    { id: "letter", text: "Write it as a letter to someone who will never read it.",
      notWith: ["smarter-reader"] },
    { id: "numbered-claims", text: "Nine numbered claims. No connecting paragraphs." },
    { id: "one-paragraph", text: "One paragraph. No breaks, no headings." },
    { id: "end-on-question", text: "End on a question you genuinely can't answer.",
      notWith: ["stop-early"] },
    { id: "recipe", text: "Borrow the structure of a recipe: ingredients, then method.",
      onlyFor: ["question", "observation"], notWith: ["concede-first", "change-mind"] },
    { id: "same-opening", text: "Begin every paragraph with the same three words." },
    { id: "weakest-first", text: "Start with your weakest argument. Build to your strongest.",
      onlyFor: ["question", "position"], notWith: ["define-terms", "concede-first", "change-mind", "stop-early"] },
    { id: "dialogue", text: "Write it as an argument between two people who both have a point.",
      onlyFor: ["question", "position", "scenario"], notWith: ["argue-other-side", "concede-first", "one-memory", "change-mind"] },
    { id: "short-paragraphs", text: "No paragraph longer than three sentences." }
  ],

  lenses: [
    { id: "argue-other-side", text: "Argue for the answer you don't believe. Mean it.",
      onlyFor: ["question", "scenario"], notWith: ["dialogue"] },
    { id: "one-memory", text: "Use exactly one memory of your own as evidence. No more.",
      notWith: ["no-first-person", "dialogue"] },
    { id: "no-adjectives", text: "No adjectives in your first three sentences." },
    { id: "define-terms", text: "Define your key word before you argue anything.",
      onlyFor: ["question", "position"], notWith: ["scene-first", "weakest-first"] },
    { id: "no-internet", text: "No examples from the internet or the news." },
    { id: "concede-first", text: "Concede the strongest objection before you make your case.",
      onlyFor: ["question", "position"], notWith: ["scene-first", "recipe", "weakest-first", "dialogue"] },
    { id: "outside-field", text: "Borrow one comparison from a field you know well and the reader doesn't." },
    { id: "change-mind", text: "Change your mind halfway through. Make the turn visible.",
      onlyFor: ["question", "position", "scenario"], notWith: ["scene-first", "recipe", "weakest-first", "dialogue"] },
    { id: "stop-early", text: "No conclusion. Stop at the most interesting sentence.",
      notWith: ["end-on-question", "weakest-first"] },
    { id: "smarter-reader", text: "Assume the reader disagrees with you and is smarter than you.",
      onlyFor: ["question", "position", "scenario"], notWith: ["letter"] },
    { id: "funny-twice", text: "Make it funny at least twice." },
    { id: "find-exception", text: "Spend real time on the one case where your answer fails." },
    { id: "climb", text: "Start with the smallest concrete detail you can. End at the biggest idea you can defend.",
      onlyFor: ["observation", "question"] }
  ],

  /*
    musicSnapshot: songs from your own Spotify (recent plays and Liked Songs,
    as of Dec 21, 2026). Music prompts use this list when Spotify isn't
    connected. Once it is, the app reads your live listening instead.
    Delete or edit freely; it's only a fallback.
  */
  musicSnapshot: [
    { id: "snap-ybb-bomb", title: "Y.B.B. Bomb", artist: "Dubee", plays: 1 },
    { id: "snap-aint-goin", title: "I Ain't Goin' to Be Able to Do It.", artist: "Tom Skeemask", plays: 1 },
    { id: "snap-foe-tha-love", title: "Foe Tha Love of $", artist: "Bone Thugs-N-Harmony, Eazy-E", plays: 1 },
    { id: "snap-you-like", title: "You Like", artist: "Project Pat", plays: 1 },
    { id: "snap-true-tales", title: "True Tales (Mackin' Ain't No Punk Shit)", artist: "Shawty Pimp", plays: 1 },
    { id: "snap-slidin", title: "Slidin'", artist: "2 Of The Crew", plays: 1 },
    { id: "snap-feelin-real", title: "Feelin' Real Pimpish", artist: "Lil Wyte, Project Pat", plays: 1, liked: true },
    { id: "snap-make-it-hot", title: "Make It Hot", artist: "JKriv, The Disco Machine", plays: 1 },
    { id: "snap-stop-fantasy", title: "Stop Fantasy", artist: "Plustwo", plays: 1 },
    { id: "snap-rock-your-baby", title: "Rock Your Baby", artist: "George McCrae", plays: 1 },
    { id: "snap-have-it-all", title: "You Can Have It All", artist: "George McCrae", liked: true },
    { id: "snap-soft-emotion", title: "Soft Emotion", artist: "Azoto", liked: true },
    { id: "snap-say-goodbye", title: "Say Goodbye", artist: "El Michels Affair, Florence Adooni", liked: true },
    { id: "snap-arretez", title: "Arr\u00EAtez le son", artist: "Art Longo, Vico", liked: true },
    { id: "snap-groove-on", title: "Groove On", artist: "Little Beaver", plays: 1 },
    { id: "snap-barajatr", title: "Barajatr", artist: "dudeontheguitar, dododowson", liked: true },
    { id: "snap-cure-boredom", title: "cure for your boredom", artist: "Louis Metric", liked: true },
    { id: "snap-win-or-lose", title: "Win or Lose", artist: "Windy City", liked: true },
    { id: "snap-only-think", title: "I Can Only Think of You", artist: "Gwen McCrae", liked: true },
    { id: "snap-home", title: "Home", artist: "LCD Soundsystem", plays: 1 }
  ],

  sittings: [
    { id: "short", minutes: 15, words: 300, label: "15 minutes, 300 words. Do not edit." },
    { id: "standard", minutes: 25, words: 600, label: "25 minutes, 600 words. One pass of edits at the end." },
    { id: "long", minutes: 40, words: 900, label: "40 minutes, 900 words. Take the long way." }
  ]
};
