# Cipher Lock Breaker

Cipher Lock Breaker is a browser-based logic deduction game. Crack a hidden combination by studying verified clues and using the feedback from each guess.

## How to Play

1. Choose a lock: 3-Digit Vault, 4-Digit Code, or Symbol / Hex Lock.
2. Set each slot using the dial arrows or your keyboard.
3. Select **Verify Code** to submit your guess.
4. Use the feedback to narrow down the code:
   - **Exact**: the value is correct and in the correct slot.
   - **Misplaced**: the value is in the code, but in another slot.
   - **Absent**: the value is not in the code.
5. Combine the feedback with the verified constraints. Use up to three hints when needed.

### Controls

- **Left / Right arrows**: select a slot.
- **Up / Down arrows**: change the selected value.
- **Number keys**: enter a value. For the hex lock, use `0–9` and `A–F` (`A=10` through `F=15`).
- **Enter**: verify the current code.
- **Backspace / Delete**: reset the selected slot to `0`.

The five-vault sequence challenges you to solve five puzzles in a row. Wins, streaks, total attempts, and your best move record are saved in your browser's local storage.

## GitHub Pages

Upload `index.html`, `style.css`, `script.js`, and `README.md` to the root of a GitHub repository. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select your main branch and the root folder, then save. Open the published Pages URL to play.
