# Citrus Cove · How a day works

The simulator lives in the Learning Center. Its pure engine in `frontend/src/studio/market.js` has no API, ledger or identity dependency. The interface stores the current play state and the latest 60 results separately for each tab and scope. No play achievements unlock family features. A replay restores the opening snapshot and replaces that result. Compare the replacement with the original before starting another day.

## Decisions

1. A first stand starts with $5. Buy three lemons and three cups for $1 per group, mix three drinks, serve three customers and count the proceeds. This introductory exercise has fixed sales and spoken prompts on supported devices.
2. A growing stand starts with $20. Choose a pack, flavor quality, quantity, price and a savings share. Empty cups carry over. Unsold mixed drinks spoil. A pack of ten costs $3, while thirty cost $6.
3. The owner starts with $40 and room for 12 drinks. Optional berry drinks cost 25¢ extra. A helper adds 12 places for $3.50 per day. A $12 press adds ten places and trims 10¢ from the 40¢ ingredient cost. A second cart costs $18, adds 14 places and seven potential visitors, and raises daily rent from $2 to $3. Each upgrade is charged once. Levels one and two never charge rent.

## Reproducible demand

A new run chooses a 32-bit seed. Each day advances it twice using `(1664525 × seed + 1013904223) modulo 2^32`. The first value selects rain, mild air, sun or heat with 6, 11, 16 or 20 visitors. The second adds a small variation from −2 to +2. Replay keeps both values fixed. These are illustrative game parameters, with no real-world sales forecasts.

- Base interest is the nonnegative sum of visitors, variation, returning customers, twice the difference between rating and three, four extra visitors for premium ingredients, the integer part of the square root of advertising cents divided by ten inside the root, and second-cart traffic.
- Classic interest decreases by one per 25¢ above $2. Berry interest has a $2.50 reference price. Offering both flavors uses 65% of classic interest and 45% of berry interest to model shared traffic and a small variety benefit. A single flavor uses its full interest. Round demand to the nearest whole customer with a floor of zero. Serve at most the number prepared for each flavor. One customer buys one drink.
- Rating starts at three and stays between one and five. Add one for premium quality and one for meeting nonzero demand. Subtract one for more than three unmet orders and one for a classic price above $3.50. Up to eight customers return, using the integer part of drinks sold times rating divided by twenty.

## Cash and profit

Purchases must fit available cash before opening. Savings can be returned to working cash. The engine pools the cost of all empty cups, assigns a rounded proportion to the cups mixed and carries the exact remaining cents forward.

- Sales equal the sum of each price times quantity sold. Product costs include ingredients and cups used for every drink made, including waste. Daily profit equals sales less product costs, rent, wages, advertising and that day's upgrades. This game expenses equipment immediately. Margin is profit divided by positive sales.
- Closing cash equals opening cash plus sales less all purchases, including unused cups, less operating outlays, upgrades and savings. The reserve receives the chosen share of positive profit capped by available cash, rounded down to cents. Cumulative profit equals closing cash plus reserve plus remaining cup value less starting capital.
- Example with eight classic drinks and a 30-pack at level two, assuming all sell for $2. Sales are $16, ingredients are $3.20, and eight cups cost $1.60. Profit is $11.20. With half saved, available cash ends at $21.20, reserve is $5.60 and 22 cups remain worth $4.40. Together these equal the $20 starting cash plus $11.20 profit.

Ten challenges check the retained reports for profit, recovery, savings, lower costs, waste, price discipline, a rainy week, a rebound after loss, equipment savings and selling both flavors. The summary reflects the current run. There are no purchases, time penalties or random rewards. Open the linked lesson after a report to revisit the idea.
