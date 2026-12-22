Feature: Title screen and intro music

  As a player
  I want to see a title screen with Play and Load options
  So that I can choose to start a new run or load a saved one

  Background:
    Given I open the Arborea game at 1280 by 720
    And the sprite atlas has loaded

  Scenario: Title screen greets on load and Play starts the run
    Given the title screen is displayed
    And the world is not interactive yet
    When I press "Enter"
    Then the run starts
    And the intro score begins
    And the game reports the score as "intro"
    And the sound indicator reads "on"