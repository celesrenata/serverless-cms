"""Regression tests for the empty section_id GSI bug.

DynamoDB rejects empty strings as GSI key attribute values
(section_id-published_at-index). Creating or updating content with an empty
section_id must therefore OMIT/REMOVE the attribute rather than store ''.
"""

import os

import boto3
import pytest


@pytest.fixture
def section_gsi_table():
    """Add the section_id GSI to the conftest-created content table."""
    dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
    table = dynamodb.Table(os.environ['CONTENT_TABLE'])
    table.update(
        AttributeDefinitions=[
            {'AttributeName': 'section_id', 'AttributeType': 'S'},
        ],
        GlobalSecondaryIndexUpdates=[
            {
                'Create': {
                    'IndexName': 'section_id-published_at-index',
                    'KeySchema': [
                        {'AttributeName': 'section_id', 'KeyType': 'HASH'},
                        {'AttributeName': 'published_at', 'KeyType': 'RANGE'},
                    ],
                    'Projection': {'ProjectionType': 'ALL'},
                }
            }
        ],
    )
    return table


@pytest.fixture
def repo(section_gsi_table):
    from shared.db import ContentRepository

    return ContentRepository()


def _base_item(content_id, **extra):
    item = {
        'id': content_id,
        'created_at': 1000,
        'type': 'post',
        'title': 'Test',
        'slug': f'slug-{content_id}',
        'content': '<p>hi</p>',
        'status': 'draft',
        'published_at': 0,
        'scheduled_at': 0,
    }
    item.update(extra)
    return item


def test_create_item_without_section_id_has_no_empty_gsi_key(repo):
    """A content item without section_id must not carry an empty-string GSI key."""
    repo.create(_base_item('c1'))
    fetched = repo.get_by_id('c1')
    assert 'section_id' not in fetched


def test_update_removes_section_id_when_unassigning(repo):
    """Unassigning a section must REMOVE the attribute, not set it to ''."""
    from shared.db import _REMOVE_SENTINEL

    repo.create(_base_item('c2', section_id='sec-1'))
    repo.update('c2', 1000, {'section_id': _REMOVE_SENTINEL, 'section_path_ids': []})
    fetched = repo.get_by_id('c2')
    assert 'section_id' not in fetched
    assert fetched.get('section_path_ids') == []


def test_update_sets_section_id_normally(repo):
    repo.create(_base_item('c3'))
    repo.update('c3', 1000, {'section_id': 'sec-9'})
    fetched = repo.get_by_id('c3')
    assert fetched['section_id'] == 'sec-9'


def test_update_empty_updates_returns_item(repo):
    """An update with no changes should not crash (empty SET/REMOVE clauses)."""
    repo.create(_base_item('c4'))
    fetched = repo.update('c4', 1000, {})
    assert fetched['id'] == 'c4'