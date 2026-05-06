# Interview Insights

## Key Findings from Interview 1

- The user expected the AI reflection to offer advice or guidance, not just a summary of their input.
  - Clarify the goal of the app via the name or home page.
- They found the AI reflection useful for identifying emotions and offering a new perspective.
- The reflection felt too detached and third-person; the user wanted it to feel more directly addressed to them.
  - Modify system prompt to be warmer and more personable.
- Quoting the users own text in the summary was distracting and unnecessary.
  - Modify system prompt to avoid using quotations.
- The Essence section should avoid quotes and instead highlight key terms or themes clearly.
  - Modify system prompt to avoid using quotations, and to bold/highlight key terms.
- The long-term insights page was mostly understood, but some language felt unclear (for example, "consistent signals from single reflections").
  - Clarify diction.
- The user wanted concrete examples in the "Methods to Improve Thinking" section to make it feel more actionable.
  - Modify system prompt to be include a real-world example.

## Key Findings from Edge Cases

- Microphone permission denials
  - Rare, but didn't Speech API did not function on Mozilla browser. Text-input affordance covers this edge case.
- Empty / Insufficient input
  - The AI struggles to formulate insights or feedback for very short reflections. A minimum word count should be tested. Alternatively, since a word count might be stressful for users, AI analysis can be disabled for short prompts.
- Long inputs
  - The AI does well parsing long inputs and no further steps are needed.

## Next Steps

- Update the AI reflection copy to address the user directly.
- Refine the summary format to avoid redundant quotes and emphasize core findings.
- Improve the insights page with clearer language and a tangible example for improvement strategies.
- add descirption to homepage that says purpose of the app
    - more distinct name --> reframe
- Make it more warm for the user
- bold key words in essence and get rid of quotes
- add description to the reflect page
- implement modal with their name, whats on your mind, "name"
- make word max so needs to be over 100 words or somet


## Key Findings from Interview 2

- Some emotions in "What would you like to focus on?" section, like stressed and overwhelmed, are similar.
- When there isn’t much entered contents, some sections might show up empty.
- The user input is repeated in multiple places, which feels a bit annoying.
  - The thinking pattern section repeats the same sentence twice.
- The “What keeps showing up” section and the “Key Reflection Signals” section display the same information, no idea why they are separated.
- Expect more emotional encourage content.
- Long-term reflection performs better than short-term reflection in general.
- Overall, the user experience is smooth, with intuitive back-and-forth navigation and clearly communicated processing states.

## Key Findings from Edge Cases 2

- Short inputs
  - When the input is too short, some sections may not display any content.

## Next Steps 2

- Let users know that more input leads to more in-depth and accurate reflections.
- keep refine the summary format to avoid redundant quotes and emphasize core findings.
  - especially in thinking pattern section
- Change the repeated section to a emotional support section

## Key Findings from Interviews 3/4

- The mood modes have 5 discrete emotions, but those might not apply to someone.
- Long-term insights felt a little redundant - maybe too many separate UI cards.
- Goal of the app is still unclear.

## Next Steps 3

- Create an affordance for users who don't feel any of the 5 emotions.
- Break up the long-term insights page using different colors, explore reducing the number of UI cards.
- Work further on the description and clarifying the end goal for the user.

## Key Findings from Interviews 5

- The speech feature works well overall, but it sometimes misinterprets certain words.
- The speech and text reflections can be combined and work together to support long-term reflection.
- Long-ter, reflection can be more colorful.

## Key Findings from Interview 7

- Goal of the app is still unclear
- User is still frustrated that the AI repeats their own quotes.
- Long-term insights has a lot to parse.

## Next Steps 3

- Break up the long-term insights page using different colors, explore reducing the number of UI cards.
- Work further on the description and clarifying the end goal for the user.
- Continue developing system prompt to avoid repetition.
