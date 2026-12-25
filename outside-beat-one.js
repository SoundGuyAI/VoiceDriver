export const digitWords = Object.freeze(['zero','one','two','three','four','five','six','seven','eight','nine']);
export const digitLabel=word=>String(digitWords.indexOf(word));
export function freshGameCode(random=Math.random){return String(1000+Math.floor(random()*9000));}
export const beatOne = {
  "control-arrive": {
    "title": "Control room: overnight",
    "lines": [
      [
        "Eli",
        "It only goes off when you're here."
      ],
      [
        "Grant",
        "Then you haven't been writing it down."
      ],
      [
        "Sam",
        "Can I get to the bin?"
      ],
      [
        "Eli",
        "Sorry. Watch that wheel. It sticks."
      ]
    ],
    "act": "03 · Control room",
    "cue": "A steady machine-room hum. A cleaning cart rolls in and out.",
    "action": "Continue"
  },
  "control-code": {
    "title": "A routine interruption",
    "lines": [
      [
        "Eli",
        "That's the one."
      ],
      [
        "Grant",
        "Acknowledge it. Enter this."
      ]
    ],
    "act": "03 · Control room",
    "cue": "A buzzer interrupts the room.",
    "action": "Continue"
  },
  "control-app": {
    "title": "The app",
    "lines": [
      [
        "Eli",
        "There. Oh, before you go. Can I show you something?"
      ],
      [
        "Grant",
        "If it's another dashboard, no."
      ],
      [
        "Eli",
        "It's an assistant. On my phone. It'll take a yes, a no, a number. Maybe a direction."
      ],
      [
        "Grant",
        "That's it? Hand it here."
      ],
      [
        "Sam",
        "I left my gloves. What are you two looking at?"
      ],
      [
        "Grant",
        "Come here. Ask it something. Go on."
      ]
    ],
    "act": "03 · Control room",
    "cue": "The cart returns.",
    "action": "Continue"
  },
  "control-lottery": {
    "title": "Seven digits",
    "lines": [
      [
        "Sam",
        "All right, assistant. Give me seven digits for my ticket. One at a time. I'll write them down."
      ]
    ],
    "act": "03 · Control room",
    "question": "Give Sam one digit at a time."
  },
  "control-done": {
    "title": "Written down",
    "lines": [
      [
        "Sam",
        "Seven. Got them. Now where did I put those gloves?"
      ]
    ],
    "act": "03 · Control room",
    "action": "Continue"
  },
  "dorm-start": {
    "title": "Dorm: magic eight ball",
    "lines": [
      [
        "Dev",
        "Check this out. Check this out."
      ],
      [
        "Jules",
        "No. Turn it down. Give it here."
      ],
      [
        "Dev",
        "Assistant, is my plant mad at me?"
      ]
    ],
    "act": "04 · Dorm",
    "cue": "Two college friends try not to laugh too loudly.",
    "question": "Is the plant mad at Dev?"
  },
  "dorm-plant-yes": {
    "title": "The plant: yes",
    "lines": [
      [
        "Dev",
        "I knew it. Look away, Fern."
      ]
    ],
    "act": "04 · Dorm",
    "action": "Continue"
  },
  "dorm-plant-no": {
    "title": "The plant: no",
    "lines": [
      [
        "Dev",
        "See? We're fine."
      ]
    ],
    "act": "04 · Dorm",
    "action": "Continue"
  },
  "dorm-pizza": {
    "title": "Next question",
    "lines": [
      [
        "Jules",
        "My turn. Should I send the pizza place an apology?"
      ]
    ],
    "act": "04 · Dorm",
    "question": "Should Jules apologize to the pizza place?"
  },
  "dorm-pizza-yes": {
    "title": "Pizza: yes",
    "lines": [
      [
        "Jules",
        "Okay. One draft. No promises."
      ]
    ],
    "act": "04 · Dorm",
    "action": "Continue"
  },
  "dorm-pizza-no": {
    "title": "Pizza: no",
    "lines": [
      [
        "Jules",
        "Great. The feud continues."
      ]
    ],
    "act": "04 · Dorm",
    "action": "Continue"
  },
  "dorm-laundry": {
    "title": "Last question",
    "lines": [
      [
        "Dev",
        "Will my laundry ever come back?"
      ]
    ],
    "act": "04 · Dorm",
    "question": "Will the laundry come back?"
  },
  "dorm-laundry-yes": {
    "title": "Laundry: yes",
    "lines": [
      [
        "Jules",
        "Tell it I'm up till two."
      ]
    ],
    "act": "04 · Dorm",
    "playtestEnd": true
  },
  "dorm-laundry-no": {
    "title": "Laundry: no",
    "lines": [
      [
        "Jules",
        "It died doing what it loved."
      ]
    ],
    "act": "04 · Dorm",
    "playtestEnd": true
  }
};
export const beatOneLineStarts=Object.freeze({
  "control-arrive": [
    2.048,
    4.177,
    5.719
  ],
  "control-code": [
    1.609
  ],
  "control-app": [
    3.089,
    5.513,
    12.183,
    14.552,
    18.365
  ],
  "dorm-start": [
    1.927,
    4.666
  ]
});
