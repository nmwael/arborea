Feature: Sound and music
  As a player
  I want quiet, original sound that starts only after I press a key
  So that the signal room feels alive without autoplay noise

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded

  Scenario: Sound waits for the first key press
    Then the game reports sound as locked
    And the sound indicator reads "on"
    When I press "w"
    Then the game reports sound as unlocked
    And the game reports ambience as playing

  Scenario: The first key press starts the intro score
    When I press "w"
    Then the game reports the score as "intro"

  Scenario: Muting and unmuting is announced in the HUD
    When I press "w"
    And I press "n"
    Then the game reports sound as muted
    And the sound indicator reads "off"
    And the HUD message says "Sound off."
    When I press "n"
    Then the game reports sound as unmuted
    And the sound indicator reads "on"
    And the HUD message says "Sound on."
