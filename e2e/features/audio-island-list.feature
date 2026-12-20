Feature: Island score list on audio workbench
  As a developer
  I want to see the island score list on the audio workbench page
  So that I can verify all island scores are available

  Background:
    Given I open the audio workbench at http://localhost:5173/dev/audio.html
    And the page has loaded

  Scenario: Island scores are displayed in the scores section
    Then the scores section contains island cards
    And there are island cards for each known island

  Scenario: Each island card has a play button
    Given I open the audio workbench at http://localhost:5173/dev/audio.html
    When the page loads
    Then each island card has a "Play" button